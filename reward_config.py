"""Importes configurables con seis identidades inmutables por aparición."""
from biblioteca_validacion import require
DEFAULT_REWARDS = dict(giftA=25, giftB=25, stealA=100, stealB=75, challengeA=50, challengeB=50)
SLOTS = list(DEFAULT_REWARDS)


def validate_amounts(a, limits, balanced=False):
    require(isinstance(a, dict) and set(a) == set(SLOTS) and all(type(a[k]) is int and 1 <= a[k] <= limits['max'] for k in SLOTS), 'Importes configurables inválidos.')
    if balanced:
        require(max(a['stealA'], a['stealB']) <= 100 and all(a[k] + n <= limits['max'] for k, n in CHALLENGE_TRANSFERS.items()), 'Importes fuera del balance aprobado.')
    require(a['stealA']+a['stealB'] <= -limits['min'], 'Los robos superan el descuento máximo aprobado.')


def validate_deck(f, g):
    validate_amounts(f['rewardAmounts'], g['scoring'], f['rewardSchema'] == 2)
    cards = f['rewardCards']
    require(f['rewardSchema'] in (1, 2) and len(cards) == 6 and {c.get('slot') for c in cards} == set(SLOTS), 'Identidades de premios inválidas.')
    for c in cards:
        i = SLOTS.index(c['slot'])
        require(c['kind'] == ('gift' if i < 2 else 'steal' if i < 4 else 'challenge') and c['amount'] == f['rewardAmounts'][c['slot']] and c.get('challengeIndex') == (i-4 if i >= 4 else None), 'Tarjeta distinta al importe congelado.')


def challenge_index(c):
    return c.get('challengeIndex', 0 if c['amount'] == 100 else 1)


CHALLENGE_TRANSFERS = {'challengeA': 75, 'challengeB': 50}


def settle_rewards(f, ids):
    """Mismo reparto entero que el conductor, en el orden original de equipos."""
    balances = f['rewardSnapshot']['balances']
    top = max(balances[tid] for tid in ids)
    leaders = [tid for tid in ids if balances[tid] == top]
    points = dict.fromkeys(ids, 0)
    requests, sources = {}, {}
    for tid in ids:
        if tid not in f['choices']:
            continue
        card = f['rewardCards'][f['choices'][tid]]
        limit = card['amount']
        if card['kind'] == 'gift':
            points[tid] = limit
            continue
        if card['kind'] == 'challenge':
            passed = f['rewardDecisions'].get(tid, {}).get('success')
            if type(passed) is not bool:
                return None
            if not passed:
                continue
            points[tid] = limit
            limit = CHALLENGE_TRANSFERS[card['slot']]
        amount = min(limit, (top - balances[tid]) // 2)
        if amount > 0:
            requests[tid] = amount
    total = sum(requests.values())
    pool = min(total, 150, top * len(leaders))
    if total > pool:
        order = sorted(requests, key=lambda tid: requests[tid] * pool % total, reverse=True)
        requests = {tid: n * pool // total for tid, n in requests.items()}
        for tid in order[:pool - sum(requests.values())]:
            requests[tid] += 1
    cursor = 0
    for tid, amount in requests.items():
        debits = {}
        for _ in range(amount):
            source = leaders[cursor % len(leaders)]
            cursor += 1
            points[source] -= 1
            debits[source] = debits.get(source, 0) + 1
        points[tid] += amount
        sources[tid] = [{'from': source, 'amount': n} for source, n in debits.items()]
    return {'points': points, 'sources': sources}
