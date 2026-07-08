import json
import math
import random

import numpy as np

SCALE = 10000.0
GAMMA_REQ = 1000.0
GAMMA_LIMIT = 1000.0
GAMMA_BUDGET = 10.0
GAMMA_CARD = 100000.0
SLOT_HOURS = 10.0


def _bit_count(max_margin):
    margin = max(0, int(math.ceil(max_margin)))
    if margin <= 0:
        return 0
    return int(math.floor(math.log2(margin))) + 1


def _add_square(q, coeffs, constant, gamma):
    for idx_a, coeff_a in coeffs:
        q[idx_a, idx_a] += gamma * (coeff_a * coeff_a + 2.0 * constant * coeff_a)
    length = len(coeffs)
    for a in range(length):
        idx_a, coeff_a = coeffs[a]
        for b in range(a + 1, length):
            idx_b, coeff_b = coeffs[b]
            value = gamma * coeff_a * coeff_b
            q[idx_a, idx_b] += value
            q[idx_b, idx_a] += value


def _qubo_from_dense(q):
    qubo = {}
    rows, cols = q.shape
    for row in range(rows):
        diagonal = float(q[row, row])
        if abs(diagonal) > 1e-12:
            qubo[(row, row)] = diagonal
        for col in range(row + 1, cols):
            value = float(q[row, col] + q[col, row])
            if abs(value) > 1e-12:
                qubo[(row, col)] = value
    return qubo


def _sample_with_neal(q, num_reads):
    import neal

    sampler = neal.SimulatedAnnealingSampler()
    response = sampler.sample_qubo(_qubo_from_dense(q), num_reads=num_reads)
    sample = response.first.sample
    result = np.zeros(q.shape[0], dtype=np.int8)
    for key, value in sample.items():
        result[int(key)] = int(value)
    return result


def _sample_with_numpy_sa(q, num_reads=20, sweeps=1600):
    n_vars = q.shape[0]
    if n_vars == 0:
        return np.zeros(0, dtype=np.int8)

    abs_values = np.abs(q[np.nonzero(q)])
    base_temp = float(np.percentile(abs_values, 75)) if abs_values.size > 0 else 1.0
    start_temp = max(1.0, base_temp * 8.0)
    end_temp = max(0.001, start_temp * 0.001)
    total_steps = max(sweeps, n_vars * 4)

    best_x = np.zeros(n_vars, dtype=np.int8)
    best_energy = float('inf')

    for read_index in range(num_reads):
        rng = random.Random(7919 + read_index)
        x = np.array([1 if rng.random() < 0.15 else 0 for _ in range(n_vars)], dtype=np.int8)
        field = q @ x
        energy = float(x @ field)

        for step in range(total_steps):
            index = rng.randrange(n_vars)
            direction = 1 if x[index] == 0 else -1
            delta = float(2.0 * direction * field[index] + q[index, index])
            ratio = step / max(1, total_steps - 1)
            temperature = start_temp * ((end_temp / start_temp) ** ratio)

            if delta <= 0.0 or rng.random() < math.exp(-delta / max(temperature, 1e-9)):
                x[index] = 1 - x[index]
                field = field + direction * q[:, index]
                energy += delta
                if energy < best_energy:
                    best_energy = energy
                    best_x = x.copy()

    return best_x


def _sample_qubo(q, package_strategy, num_reads=20):
    if q.shape[0] == 0:
        return np.zeros(0, dtype=np.int8)
    if package_strategy.get('neal'):
        try:
            return _sample_with_neal(q, num_reads)
        except Exception:
            # neal がブラウザ環境で実行時失敗した場合も Python 内のSAへ切り替える。
            return _sample_with_numpy_sa(q, num_reads=num_reads)
    return _sample_with_numpy_sa(q, num_reads=num_reads)


def _annual_variable_plan(data):
    variables = []
    y_vars = {}
    eligible = []
    for employee_index, cards in enumerate(data['specialClauseCards']):
        is_internal = data['isExternal'][employee_index] == 0
        extension = data['extendedMaxHours'][employee_index] - data['maxHours'][employee_index]
        if is_internal and cards > 0 and extension > 0:
            eligible.append(employee_index)
            for month_index in range(12):
                y_vars[(employee_index, month_index)] = len(variables)
                variables.append(('y', employee_index, month_index))
    return variables, y_vars, eligible


def solve_annual(input_json, package_strategy_json):
    data = json.loads(input_json)
    package_strategy = json.loads(package_strategy_json)
    variables, y_vars, eligible = _annual_variable_plan(data)

    slack_vars = {}
    for employee_index in eligible:
        limit = min(5, int(data['specialClauseCards'][employee_index]))
        for bit in range(_bit_count(limit)):
            slack_vars[(employee_index, bit)] = len(variables)
            variables.append(('card_slack', employee_index, bit))

    q = np.zeros((len(variables), len(variables)), dtype=np.float64)
    base_capacity = float(sum(data['maxHours']))

    for month_index, demand in enumerate(data['monthlyDemandForecast']):
        coeffs = []
        for employee_index in eligible:
            extension = float(data['extendedMaxHours'][employee_index] - data['maxHours'][employee_index])
            coeffs.append((y_vars[(employee_index, month_index)], extension))
        _add_square(q, coeffs, base_capacity - float(demand), 1.0)

    for employee_index in eligible:
        limit = min(5, int(data['specialClauseCards'][employee_index]))
        coeffs = [(y_vars[(employee_index, month_index)], 1.0) for month_index in range(12)]
        for bit in range(_bit_count(limit)):
            coeffs.append((slack_vars[(employee_index, bit)], float(2 ** bit)))
        _add_square(q, coeffs, -float(limit), GAMMA_CARD)

    sample = _sample_qubo(q, package_strategy, num_reads=24)

    allocations = []
    effective_limits = []
    for employee_index, employee_id in enumerate(data['employeeIds']):
        uses_current_month = 0
        annual_uses = 0
        for month_index in range(12):
            var_index = y_vars.get((employee_index, month_index))
            used = 1 if var_index is not None and sample[var_index] == 1 else 0
            annual_uses += used
            if used == 1:
                allocations.append({'employeeId': employee_id, 'month': month_index + 1, 'cardsUsed': 1})
            if month_index == 0:
                uses_current_month = used
        extension = data['extendedMaxHours'][employee_index] - data['maxHours'][employee_index]
        effective_limits.append(float(data['maxHours'][employee_index] + extension * uses_current_month))

    annual_demands = []
    for month_index, demand in enumerate(data['monthlyDemandForecast']):
        capacity = base_capacity
        for employee_index in eligible:
            var_index = y_vars[(employee_index, month_index)]
            if sample[var_index] == 1:
                capacity += data['extendedMaxHours'][employee_index] - data['maxHours'][employee_index]
        annual_demands.append({
            'month': month_index + 1,
            'forecastHours': int(demand),
            'capacityHours': int(capacity),
        })

    return json.dumps({
        'cardAllocations': sorted(allocations, key=lambda item: (item['month'], item['employeeId'])),
        'annualDemands': annual_demands,
        'effectiveLimits': effective_limits,
        'packageStrategy': package_strategy,
    })


def solve_monthly(input_json, annual_json, package_strategy_json):
    data = json.loads(input_json)
    annual = json.loads(annual_json)
    package_strategy = json.loads(package_strategy_json)
    effective_limits = annual['effectiveLimits']

    employee_count = len(data['employeeIds'])
    project_count = len(data['projectIds'])
    variables = []
    x_vars = {}

    for employee_index in range(employee_count):
        slots = int(math.ceil(max(0.0, effective_limits[employee_index]) / SLOT_HOURS))
        for project_index in range(project_count):
            for slot_index in range(slots):
                x_vars[(employee_index, project_index, slot_index)] = len(variables)
                variables.append(('x', employee_index, project_index, slot_index))

    limit_slack_vars = {}
    for employee_index in range(employee_count):
        limit = max(0.0, effective_limits[employee_index])
        for bit in range(_bit_count(limit / SLOT_HOURS)):
            limit_slack_vars[(employee_index, bit)] = len(variables)
            variables.append(('limit_slack', employee_index, bit))

    upper_slack_vars = {}
    lower_slack_vars = {}
    max_possible_project_costs = []
    for project_index in range(project_count):
        max_possible = 0.0
        for employee_index in range(employee_count):
            rate = 1.5 if data['isExternal'][employee_index] == 1 else 1.0
            cost_per_hour = data['baseCosts'][employee_index] * rate / 160.0
            max_possible += max(0.0, effective_limits[employee_index]) * cost_per_hour / SCALE
        max_possible_project_costs.append(max_possible)

        if data['requiredHours'][project_index] > 0:
            upper_margin = max(float(data['maxCosts'][project_index]) / SCALE, max_possible)
            for bit in range(_bit_count(upper_margin)):
                upper_slack_vars[(project_index, bit)] = len(variables)
                variables.append(('upper_slack', project_index, bit))

            lower_margin = max(0.0, max_possible - float(data['minCosts'][project_index]) / SCALE)
            for bit in range(_bit_count(lower_margin)):
                lower_slack_vars[(project_index, bit)] = len(variables)
                variables.append(('lower_slack', project_index, bit))

    q = np.zeros((len(variables), len(variables)), dtype=np.float64)

    for (employee_index, project_index, slot_index), var_index in x_vars.items():
        del project_index, slot_index
        rate = 1.5 if data['isExternal'][employee_index] == 1 else 1.0
        cost_per_hour = data['baseCosts'][employee_index] * rate / 160.0
        q[var_index, var_index] += SLOT_HOURS * (cost_per_hour / SCALE)

    for project_index in range(project_count):
        required = float(data['requiredHours'][project_index])
        if required <= 0.0:
            continue
        coeffs = []
        for (employee_index, target_project_index, slot_index), var_index in x_vars.items():
            del employee_index, slot_index
            if target_project_index == project_index:
                coeffs.append((var_index, SLOT_HOURS))
        _add_square(q, coeffs, -required, GAMMA_REQ)

    for employee_index in range(employee_count):
        coeffs = []
        for (target_employee_index, project_index, slot_index), var_index in x_vars.items():
            del project_index, slot_index
            if target_employee_index == employee_index:
                coeffs.append((var_index, SLOT_HOURS))
        for bit in range(_bit_count(effective_limits[employee_index] / SLOT_HOURS)):
            coeffs.append((limit_slack_vars[(employee_index, bit)], SLOT_HOURS * float(2 ** bit)))
        _add_square(q, coeffs, -float(effective_limits[employee_index]), GAMMA_LIMIT)

    for project_index in range(project_count):
        if data['requiredHours'][project_index] <= 0:
            continue

        cost_coeffs = []
        for (employee_index, target_project_index, slot_index), var_index in x_vars.items():
            del slot_index
            if target_project_index != project_index:
                continue
            rate = 1.5 if data['isExternal'][employee_index] == 1 else 1.0
            cost_per_hour = data['baseCosts'][employee_index] * rate / 160.0
            cost_coeffs.append((var_index, SLOT_HOURS * cost_per_hour / SCALE))

        upper_coeffs = list(cost_coeffs)
        upper_margin = max(float(data['maxCosts'][project_index]) / SCALE, max_possible_project_costs[project_index])
        for bit in range(_bit_count(upper_margin)):
            upper_coeffs.append((upper_slack_vars[(project_index, bit)], float(2 ** bit)))
        _add_square(q, upper_coeffs, -float(data['maxCosts'][project_index]) / SCALE, GAMMA_BUDGET)

        lower_coeffs = list(cost_coeffs)
        lower_margin = max(0.0, max_possible_project_costs[project_index] - float(data['minCosts'][project_index]) / SCALE)
        for bit in range(_bit_count(lower_margin)):
            lower_coeffs.append((lower_slack_vars[(project_index, bit)], -float(2 ** bit)))
        _add_square(q, lower_coeffs, -float(data['minCosts'][project_index]) / SCALE, GAMMA_BUDGET)

    sample = _sample_qubo(q, package_strategy, num_reads=20)

    hours = {}
    for (employee_index, project_index, slot_index), var_index in x_vars.items():
        del slot_index
        key = (employee_index, project_index)
        hours[key] = hours.get(key, 0.0) + (SLOT_HOURS if sample[var_index] == 1 else 0.0)

    assignments = []
    for employee_index, employee_id in enumerate(data['employeeIds']):
        for project_index, project_id in enumerate(data['projectIds']):
            assignments.append({
                'employeeId': employee_id,
                'projectId': project_id,
                'hours': int(hours.get((employee_index, project_index), 0.0)),
            })

    return json.dumps({'assignments': assignments})


def merge_output(annual_json, monthly_json):
    annual = json.loads(annual_json)
    monthly = json.loads(monthly_json)
    return json.dumps({
        'assignments': monthly['assignments'],
        'cardAllocations': annual['cardAllocations'],
        'annualDemands': annual['annualDemands'],
    })

