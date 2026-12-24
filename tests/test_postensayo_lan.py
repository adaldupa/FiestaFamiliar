import copy
import json
import subprocess
import unittest
from pathlib import Path
import test_lan
lan = test_lan.lan
ROOT = Path(__file__).resolve().parents[1]

class PostensayoLAN(unittest.TestCase):
    setUp = test_lan.LANTests.setUp
    tearDown = test_lan.LANTests.tearDown
    request = test_lan.LANTests.request

    @classmethod
    def setUpClass(cls):
        cls.frames = json.loads(subprocess.check_output(['node', 'tests/postensayo-fixtures.js'], cwd=ROOT))

    def test_all_revised_turns_and_choice_owners_match_public_contract(self):
        for frame in self.frames:
            self.assertEqual(lan.public_snapshot(frame['state']), frame['public'])

    def test_save_restart_stale_write_and_private_cards(self):
        for frame in self.frames:
            e = frame['state']['contest']['events'][0]
            if e['phase'] != 'timer_active': continue
            r = e['rounds'][-1]
            if r['game']['id'] not in ['actor', 'tararea']: continue
            self.assertEqual(self.request('POST', '/api/session', {'state': frame['state'], 'revision': 0}, True)[0], 200)
            before = self.server.store.read()
            self.assertEqual(lan.Store(self.tmp.name).read(), before)
            self.assertEqual(self.request('POST', '/api/session', {'state': frame['state'], 'revision': 0}, True)[0], 409)
            public = json.loads(self.request('GET', '/api/public')[1])
            for card in r['full']['cards'].values():
                if card: self.assertNotIn(card['text'], json.dumps(public, ensure_ascii=False))
            self.assertEqual(self.server.store.read(), before)
            break

    def test_reject_tampered_mode_and_selection_order(self):
        frame = next(f for f in self.frames if f['state']['contest']['events'][0]['rounds'][-1]['game']['id'] == 'roba-y-gana' and f['state']['contest']['events'][0]['rounds'][-1]['full']['choices'])
        self.assertEqual(self.request('POST', '/api/session', {'state': frame['state'], 'revision': 0}, True)[0], 200)
        before = self.server.store.read()
        bad = copy.deepcopy(frame['state'])
        bad['contest']['events'][0]['rounds'][-1]['full']['simultaneous'] = False
        self.assertEqual(self.request('POST', '/api/session', {'state': bad, 'revision': 1}, True)[0], 400)
        self.assertEqual(self.server.store.read(), before)

    def test_revealed_transfers_use_prior_balance_and_survive_restart(self):
        script = """
        import {revised,playRevised,openRevised} from './tests/postensayo-fixtures.js';
        import {startTimer} from './src/contest-core.js';
        import {fullAction} from './src/full-engines.js';
        const s=revised(),tower=playRevised(s,'torre-traicionera');
        const r=openRevised(s,'roba-y-gana'),f=r.full;
        startTimer(s,10000);
        for(const [i,slot] of ['stealA','giftA','giftB','stealB'].entries())
          fullAction(s,'choose',{teamId:f.choiceOrder[i],index:f.rewardCards.findIndex(c=>c.slot===slot)},11000);
        console.log(JSON.stringify(s));
        fullAction(s,'reveal',{},12000);
        console.log(JSON.stringify(s));
        """
        states = subprocess.check_output(['node', '--input-type=module', '-e', script], cwd=ROOT)
        hidden, revealed = map(json.loads, states.splitlines())
        self.assertIsNone(lan.public_snapshot(hidden)['contest']['execution']['rewards'])
        self.assertEqual(self.request('POST', '/api/session', {'state': revealed, 'revision': 0}, True)[0], 200)
        store = lan.Store(self.tmp.name)
        self.assertEqual(store.read()['state'], revealed)
        public = store.read(public=True)['snapshot']['contest']
        transfers = {c['teamId']: c['balance']['sources'] for c in public['execution']['rewards'] if c['teamId'] and 'balance' in c}
        self.assertEqual(transfers, {'t1': [], 't4': [{'from': 't1', 'amount': 37}]})
        self.assertNotIn('rewardSnapshot', json.dumps(public))

    def test_balanced_settlement_matches_host_for_every_assignment(self):
        from itertools import permutations
        from reward_config import settle_rewards, DEFAULT_REWARDS
        script = """
        import {settleRewards, rewardCards, DEFAULT_REWARDS} from './src/reward-config.js';
        import fs from 'node:fs';
        const cases=JSON.parse(fs.readFileSync(0));
        console.log(JSON.stringify(cases.map(f=>settleRewards(
          {...f,rewardCards:rewardCards(DEFAULT_REWARDS)},Object.keys(f.rewardSnapshot.balances)))));
        """
        cases = []
        for scores in [[500, 250], [600, 425, 300], [700, 500, 425, 350], [301, 301, 25, 0], [11, 0, 0, 0]]:
            ids = [f't{i}' for i in range(len(scores))]
            for slots in permutations(range(6), len(ids)):
                for passed in [False, True]:
                    cases.append(dict(rewardSnapshot=dict(balances=dict(zip(ids, scores))),
                                      choices=dict(zip(ids, slots)),
                                      rewardDecisions={tid: dict(success=passed) for tid in ids}))
        results = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script],
                                                     input=json.dumps(cases).encode(), cwd=ROOT))
        cards = [dict(slot=k, amount=n, kind=k[:-1]) for k, n in DEFAULT_REWARDS.items()]
        self.assertEqual(len(results), len(cases))
        for case, expected in zip(cases, results):
            balances = case['rewardSnapshot']['balances']
            actual = settle_rewards(dict(case, rewardCards=cards), list(balances))
            self.assertEqual(actual, expected)
            self.assertLessEqual(sum(m['amount'] for rows in actual['sources'].values() for m in rows), 150)
            for tid, value in balances.items():
                self.assertGreaterEqual(value + actual['points'][tid], 0)
                rows = actual['sources'].get(tid, [])
                self.assertLessEqual(sum(m['amount'] for m in rows), (max(balances.values()) - value) // 2)
                self.assertTrue(all(balances[m['from']] == max(balances.values()) for m in rows))
