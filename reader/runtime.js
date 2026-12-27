export function createInitialRuntimeState() {
  return {
    flags: {},
    variables: {},
    inventory: {},
    history: [],
  };
}

export function evaluateConditions(state, rawConditions) {
  return rawConditions.every((item) => evaluateCondition(state, item));
}

export function applyEffects(state, rawEffects) {
  let currentState = state;

  for (const effect of rawEffects) {
    currentState = applyEffect(currentState, effect);
  }

  return currentState;
}

export function applyChoice(state, targetNodeId, effects) {
  const afterEffects = applyEffects(state, effects);

  return {
    ...afterEffects,
    history: [...afterEffects.history, targetNodeId],
  };
}

function evaluateCondition(state, input) {
  const condition = asCondition(input);

  if (!condition) {
    return false;
  }

  switch (condition.kind) {
    case 'flag': {
      const expected = condition.equals ?? true;
      return (state.flags[condition.key] ?? false) === expected;
    }

    case 'variable': {
      const left = state.variables[condition.key];
      const right = condition.value;

      switch (condition.operator) {
        case 'eq':
          return left === right;
        case 'neq':
          return left !== right;
        case 'gt':
          return toComparableNumber(left) > toComparableNumber(right);
        case 'gte':
          return toComparableNumber(left) >= toComparableNumber(right);
        case 'lt':
          return toComparableNumber(left) < toComparableNumber(right);
        case 'lte':
          return toComparableNumber(left) <= toComparableNumber(right);
      }
    }

    case 'inventory': {
      const has = state.inventory[condition.item] ?? 0;
      return has >= (condition.quantity ?? 1);
    }

    case 'visited': {
      return state.history.includes(condition.nodeId);
    }
  }
}

function applyEffect(state, input) {
  const effect = asEffect(input);

  if (!effect) {
    return state;
  }

  switch (effect.kind) {
    case 'set_flag':
      return {
        ...state,
        flags: {
          ...state.flags,
          [effect.key]: effect.value,
        },
      };

    case 'set_variable':
      return {
        ...state,
        variables: {
          ...state.variables,
          [effect.key]: effect.value,
        },
      };

    case 'increment_variable': {
      const current = Number(state.variables[effect.key] ?? 0);
      return {
        ...state,
        variables: {
          ...state.variables,
          [effect.key]: current + effect.amount,
        },
      };
    }

    case 'add_inventory': {
      const current = state.inventory[effect.item] ?? 0;
      return {
        ...state,
        inventory: {
          ...state.inventory,
          [effect.item]: current + (effect.quantity ?? 1),
        },
      };
    }

    case 'remove_inventory': {
      const current = state.inventory[effect.item] ?? 0;
      return {
        ...state,
        inventory: {
          ...state.inventory,
          [effect.item]: Math.max(0, current - (effect.quantity ?? 1)),
        },
      };
    }
  }
}

function asCondition(input) {
  if (!isObject(input) || typeof input.kind !== 'string') {
    return null;
  }

  switch (input.kind) {
    case 'flag':
      if (typeof input.key === 'string') {
        return {
          kind: 'flag',
          key: input.key,
          equals: typeof input.equals === 'boolean' ? input.equals : undefined,
        };
      }

      return null;

    case 'variable':
      if (
        typeof input.key === 'string' &&
        typeof input.operator === 'string' &&
        ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'].includes(input.operator)
      ) {
        return {
          kind: 'variable',
          key: input.key,
          operator: input.operator,
          value: input.value ?? null,
        };
      }

      return null;

    case 'inventory':
      if (typeof input.item === 'string') {
        return {
          kind: 'inventory',
          item: input.item,
          quantity:
            typeof input.quantity === 'number' && Number.isFinite(input.quantity)
              ? input.quantity
              : undefined,
        };
      }

      return null;

    case 'visited':
      if (typeof input.nodeId === 'string') {
        return {
          kind: 'visited',
          nodeId: input.nodeId,
        };
      }

      return null;

    default:
      return null;
  }
}

function asEffect(input) {
  if (!isObject(input) || typeof input.kind !== 'string') {
    return null;
  }

  switch (input.kind) {
    case 'set_flag':
      if (typeof input.key === 'string' && typeof input.value === 'boolean') {
        return {
          kind: 'set_flag',
          key: input.key,
          value: input.value,
        };
      }
      return null;

    case 'set_variable':
      if (typeof input.key === 'string') {
        return {
          kind: 'set_variable',
          key: input.key,
          value: input.value ?? null,
        };
      }
      return null;

    case 'increment_variable':
      if (
        typeof input.key === 'string' &&
        typeof input.amount === 'number' &&
        Number.isFinite(input.amount)
      ) {
        return {
          kind: 'increment_variable',
          key: input.key,
          amount: input.amount,
        };
      }
      return null;

    case 'add_inventory':
      if (typeof input.item === 'string') {
        return {
          kind: 'add_inventory',
          item: input.item,
          quantity:
            typeof input.quantity === 'number' && Number.isFinite(input.quantity)
              ? input.quantity
              : undefined,
        };
      }
      return null;

    case 'remove_inventory':
      if (typeof input.item === 'string') {
        return {
          kind: 'remove_inventory',
          item: input.item,
          quantity:
            typeof input.quantity === 'number' && Number.isFinite(input.quantity)
              ? input.quantity
              : undefined,
        };
      }
      return null;

    default:
      return null;
  }
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toComparableNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}
