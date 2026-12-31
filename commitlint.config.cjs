// Conventional Commits : les mêmes types que la vérification du titre de PR dans ci.yml.
// Utilisé en local si on ajoute un hook (lefthook ou husky) ; la CI vérifie déjà le titre des PR.
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'docs', 'chore', 'refactor', 'test', 'ci', 'perf', 'build'],
    ],
    'subject-case': [0],
  },
}
