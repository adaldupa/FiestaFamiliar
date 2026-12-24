from reward_config import validate_deck, challenge_index, settle_rewards, CHALLENGE_TRANSFERS
"""Validación y proyección LAN de motores definitivos; no expone bancos ni objetivos."""
import math
from biblioteca_validacion import require


def integer(n): return type(n) is int and n >= 0

def finite(n): return type(n) in (int, float) and math.isfinite(n)


def calculate(e, r):
    f = r['full']
    eligible = [t for t in e['teams'] if r['representatives'][t['id']] is not None]
    if f.get('scoreOverride'):
        return dict(f['scoreOverride']['points'])
    if f['mode'] == 'special':
        if f.get('rewardSchema') == 2:
            require(f['revealed'] and f.get('rewardPolicy') == 'comeback-v2', 'Falta revelar las tarjetas.')
            result = settle_rewards(f, [t['id'] for t in e['teams']])
            require(result is not None, 'Falta validar un reto.')
            return result['points']
        if f.get('rewardPolicy'):
            before = f['rewardSnapshot']['balances']
            balances, available = dict(before), dict(before)
            for t in eligible:
                c = f['rewardCards'][f['choices'][t['id']]]
                if c['kind'] == 'gift' or c['kind'] == 'challenge' and f['rewardDecisions'][t['id']]['success']:
                    balances[t['id']] += c['amount']
            for t in eligible:
                c = f['rewardCards'][f['choices'][t['id']]]
                if c['kind'] == 'steal':
                    target = f['rewardSnapshot']['targets'][t['id']]
                    require(f['rewardDecisions'][t['id']]['targetId'] == target, 'Robo ajeno a la clasificación previa.')
                    amount = min(c['amount'], max(0, available[target]))
                    available[target] -= amount
                    balances[target] -= amount
                    balances[t['id']] += amount
            return {tid: balances[tid]-before[tid] for tid in balances}
        balances = {t['id']: sum(m['amount'] for m in e['ledger'] if m['status'] == 'active' and m['teamId'] == t['id'] and m['roundId'] != r['id']) for t in e['teams']}
        before = dict(balances)
        for t in eligible:
            c = f['rewardCards'][f['choices'][t['id']]]
            if c['kind'] == 'gift' or c['kind'] == 'challenge' and f['rewardDecisions'][t['id']]['success']:
                balances[t['id']] += c['amount']
        for t in eligible:
            c = f['rewardCards'][f['choices'][t['id']]]
            if c['kind'] == 'steal':
                target = f['rewardDecisions'][t['id']]['targetId']
                require(target in balances and target != t['id'], 'Víctima inválida.')
                amount = min(c['amount'], max(0, balances[target]))
                balances[target] -= amount
                balances[t['id']] += amount
        return {tid: balances[tid]-before[tid] for tid in balances}
    values = {}
    for t in eligible:
        tid = t['id']
        if f['mode'] == 'closeness':
            values[tid] = abs(f['estimates'][tid]-f['target'])
        elif f['mode'] == 'hits':
            n = f['results'][tid]['hits']
            if n > 0: values[tid] = -n
        elif f['results'].get(tid, {}).get('completed'):
            values[tid] = f['results'][tid]['ms']
    return {t['id']: r['game']['scoring'].get('positions', [100, 75, 50, 25])[sum(v < values[t['id']] for v in values.values())] if t['id'] in values else 0 for t in e['teams']}


def validate_full(e, r):
    f, g = r['full'], r['game']
    tids = {t['id'] for t in e['teams']}
    require(g.get('executionVersion') == 1 and f['version'] == 1 and f['mode'] == g['scoring']['mode'], 'Motor definitivo inválido.')
    if 'manualRevision' in f:
        require(f['manualRevision'] == 1 and g.get('manualRevision') == 1 and f['simultaneous'] == (g['executionMode'] == 'simultaneous'), 'Modalidad de ejecución alterada.')
    cards = {c['id']: c for c in g['cards']}
    used = f['usedCards']
    require(len(used) == len(set(used)) and all(x.startswith(g['id']+':') and x[len(g['id'])+1:] in cards for x in used), 'Tarjetas usadas inválidas.')
    require(len(f['deck']) == len({c['id'] for c in f['deck']}) and all(cards.get(c['id']) == c and g['id']+':'+c['id'] not in used for c in f['deck']), 'Banco adulterado.')
    for tid, c in f['cards'].items():
        require(tid in tids and (c is None or cards.get(c['id']) == c and g['id']+':'+c['id'] in used), 'Tarjeta activa inválida.')
    clock = f['clock']
    require(clock['durationMs'] == (g['seconds'] if g['seconds'] is not None else 3600)*1000 and finite(clock['remainingMs']) and 0 <= clock['remainingMs'] <= clock['durationMs'] and clock['status'] in ['idle', 'running', 'paused', 'finished'], 'Reloj inválido.')
    require(finite(f['elapsedMs']) and f['elapsedMs'] >= 0 and (finite(clock['deadline']) and finite(f['startedAt']) if clock['status'] == 'running' else clock['deadline'] is None), 'Referencia temporal inválida.')
    require(len(f['logs']) == len({x['id'] for x in f['logs']}) == len({x['cardId'] for x in f['logs']}) and all(x['teamId'] in tids and x['cardId'] in cards and x['action'] in ['correct', 'pass', 'infraction'] for x in f['logs']), 'Registro de aciertos inválido.')
    for tid, v in f['results'].items():
        if f.get('manualRevision') and f['mode'] == 'position' and v['completed']:
            require(integer(v['ms']) and (g.get('unlimited') or v['ms'] <= clock['durationMs']), 'Tiempo inválido.')
        require(tid in tids and type(v['completed']) is bool and (v['ms'] is None or integer(v['ms'])) and integer(v['hits']), 'Resultado inválido.')
    require(f['target'] is None or integer(f['target']), 'Objetivo inválido.')
    require(all(tid in tids and integer(v) for tid, v in f['estimates'].items()), 'Estimaciones inválidas.')
    expected = {('gift', 100), ('gift', 75), ('steal', 50), ('steal', 25), ('challenge', 100), ('challenge', 50)}
    require((g.get('rewardBalance') == 2) == (f.get('rewardSchema') == 2), 'Versión de premios inconsistente.')
    if f.get('rewardSchema') == 2:
        require(g['id'] == 'roba-y-gana' and f.get('manualRevision') == 1 and
                (not f['revealed'] or f.get('choiceOrder') and f.get('rewardPolicy') == 'comeback-v2'), 'Falta la clasificación del reparto.')
    if 'rewardSchema' in f:
        validate_deck(f, g)
    else:
        require(len(f['rewardCards']) == 6 and {(c['kind'], c['amount']) for c in f['rewardCards']} == expected, 'Premios inválidos.')
    require(len(f['choices']) == len(set(f['choices'].values())) and all(tid in tids and integer(n) and n < 6 for tid, n in f['choices'].items()), 'Elecciones inválidas.')
    for tid, d in f['rewardDecisions'].items():
        require(tid in tids and tid in f['choices'], 'Decisión de premio inválida.')
        card = f['rewardCards'][f['choices'][tid]]
        if f.get('rewardSchema') == 2:
            require(f['revealed'] and card['kind'] == 'challenge', 'Solo el conductor valida los retos.')
        require(d.get('targetId') in tids and d['targetId'] != tid if card['kind'] == 'steal' else card['kind'] == 'challenge' and type(d.get('success')) is bool, 'Resolución inválida.')
    if 'choiceOrder' in f:
        order = f['choiceOrder']
        require(f.get('manualRevision') == 1 and f['mode'] == 'special' and len(order) == len(set(order)) and set(order) == {t for t in tids if r['representatives'][t] is not None}, 'Orden de elección inválido.')
        require(set(order[:len(f['choices'])]) == set(f['choices']), 'Elección fuera de turno.')
    if f['revealed']:
        require(all(r['representatives'][t['id']] is None or t['id'] in f['choices'] for t in e['teams']), 'Revelación anticipada.')
    if e['activeRoundId'] == r['id'] and e['phase'] in ['timer_active', 'timer_paused']:
        require(clock['status'] == ('running' if e['phase'] == 'timer_active' else 'paused'), 'Fase y reloj distintos.')
    if f.get('rewardPolicy'):
        snap = f['rewardSnapshot']
        require(snap.get('version') == 1 and len(snap['basis']) == len({m['id'] for m in snap['basis']}) and all(any(old['id'] == m['id'] and old['teamId'] == m['teamId'] and old['amount'] == m['amount'] and old['roundId'] != r['id'] for old in e['ledger']) for m in snap['basis']), 'Base previa inválida.')
        require(all(snap['balances'][tid] == sum(m['amount'] for m in snap['basis'] if m['teamId'] == tid) >= 0 for tid in tids), 'Saldo previo alterado.')
        ordered = sorted([t['id'] for t in e['teams']], key=lambda tid: -snap['balances'][tid])
        require(all(snap['targets'][tid] == next(other for other in ordered if other != tid) for tid in tids), 'Víctima ajena a la clasificación previa.')
    if r.get('status') == 'completed':
        active = next((a for a in r['attempts'] if a['status'] == 'active'), None)
        require(active is not None and {tid: row['points'] for tid, row in active['outcomes'].items()} == calculate(e, r), 'Asignación distinta al cálculo definitivo.')
    if r.get('draft') and not r['draft'].get('manualOverride'):
        require({tid: row['points'] for tid, row in r['draft']['outcomes'].items()} == calculate(e, r), 'Cálculo adulterado.')


def public_full(r, phase=None):
    f = r['full']
    card = f['cards'].get(r['currentTeamId']) if phase == 'timer_active' and f['clock']['status'] == 'running' and r['game']['id'] in ['palabras-prohibidas', 'hazme-sonido'] and r['game']['scoring']['mode'] == 'hits' else None
    public = {'simultaneous': f['simultaneous'], 'unlimited': r['game'].get('unlimited') is True,
            'progress': [] if r['game']['id'] == 'manos-mantequilla' else [{'teamId': t['teamId'], 'hits': t.get('bounces', 0) if r['game']['id'] == 'rebote-imposible' else None, 'completed': f['results'].get(t['teamId'], {}).get('completed') is True} for t in r['turns']],
            'rewards': [dict(index=i, kind=c['kind'], amount=c['amount'], teamId=next((tid for tid, index in f['choices'].items() if index == i), None), challenge=f['challenges'][challenge_index(c)] if c['kind'] == 'challenge' else None) for i, c in enumerate(f['rewardCards'])] if f['revealed'] else None}

    if f['revealed'] and f.get('rewardSchema') == 2:
        result = settle_rewards(f, [turn['teamId'] for turn in r['turns']])
        for reward in public['rewards']:
            if reward['kind'] == 'gift':
                continue
            tid = reward['teamId']
            limit = reward['amount'] if reward['kind'] == 'steal' else CHALLENGE_TRANSFERS[f['rewardCards'][reward['index']]['slot']]
            passed = f['rewardDecisions'].get(tid, {}).get('success') if reward['kind'] == 'challenge' else None
            reward['balance'] = dict(limit=limit, passed=passed, sources=result['sources'].get(tid, []) if result else None)
    elif f['revealed'] and f.get('rewardPolicy') and 'choiceOrder' in f:
        available = dict(f['rewardSnapshot']['balances'])
        for turn in r['turns']:
            tid = turn['teamId']
            if tid not in f['choices']: continue
            reward = public['rewards'][f['choices'][tid]]
            if reward['kind'] != 'steal': continue
            source = f['rewardSnapshot']['targets'][tid]
            amount = min(reward['amount'], available[source])
            available[source] -= amount
            reward['transfer'] = {'from': source, 'amount': amount}
    if 'choiceOrder' in f:
        public['selection'] = {'order': list(f['choiceOrder']), 'activeTeamId': None if f['revealed'] else next((tid for tid in f['choiceOrder'] if tid not in f['choices']), None), 'cards': [{'index': i, 'teamId': next((tid for tid, index in f['choices'].items() if index == i), None)} for i in range(6)]}
    if card:
        public['publicCard'] = dict(teamId=r['currentTeamId'], id=card['id'], text=card.get('target') or card['text'])
        if r['game']['id'] == 'palabras-prohibidas': public['publicCard']['forbidden'] = list(card['forbidden'])
    return public
