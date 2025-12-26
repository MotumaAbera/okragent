const bannedPhrases = ['policy breach', 'high risk'];

export function validateManagerInputs(context) {
  const filled = (context.managerKrs ?? []).map(kr => kr.trim()).filter(Boolean);
  if (!filled.length) {
    return {
      status: 'error',
      message: 'Please paste at least one manager/leader OKR before generating yours.',
    };
  }
  return { status: 'ok', managerKrs: filled };
}

export function runDeterministicRules({ draft, ssot }) {
  const issues = [];
  const escalationActions = [];

  if (!draft.okrs?.length) {
    issues.push('No objectives generated.');
  }

  draft.okrs?.forEach((okr, idx) => {
    if (!okr.objective || okr.objective.length < 12) {
      issues.push(`Objective ${idx + 1} is too generic.`);
    }
    if (!okr.keyResults || okr.keyResults.length < 3) {
      issues.push(`Objective ${idx + 1} needs at least 3 key results.`);
    }
    okr.keyResults?.forEach((kr, krIdx) => {
      if (!/\d/.test(kr)) {
        issues.push(`Objective ${idx + 1} KR ${krIdx + 1} lacks quantitative targets.`);
      }
      const hit = bannedPhrases.find(phrase => kr.toLowerCase().includes(phrase));
      if (hit) {
        escalationActions.push(`Remove banned phrase "${hit}" from Objective ${idx + 1} KR ${krIdx + 1}.`);
      }
    });
  });

  if (!ssot?.length) {
    issues.push('Unable to retrieve SSOT context.');
  }

  if (escalationActions.length) {
    return {
      status: 'escalation',
      escalationCode: 'POLICY_REVIEW_REQUIRED',
      actions: escalationActions,
    };
  }

  if (issues.length) {
    return {
      status: 'fail',
      reasons: issues,
    };
  }

  return { status: 'pass', reasons: [] };
}

