// правила взяті зі spec.md, розділ "Модулі"
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "only-through-index",
      comment: "у чужий модуль заходимо тільки через index.ts",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/" },
      to: {
        path: "^src/modules/[^/]+/",
        pathNot: ["^src/modules/$1/", "^src/modules/[^/]+/index\\.ts$"],
      },
    },
    {
      name: "users-depends-on-nobody",
      severity: "error",
      from: { path: "^src/modules/users/" },
      to: { path: "^src/modules/(categories|expenses)/" },
    },
    {
      name: "categories-only-users",
      severity: "error",
      from: { path: "^src/modules/categories/" },
      to: { path: "^src/modules/expenses/" },
    },
    {
      name: "expenses-only-categories",
      severity: "error",
      from: { path: "^src/modules/expenses/" },
      to: { path: "^src/modules/users/" },
    },
    {
      name: "shared-knows-no-modules",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/(modules|app)" },
    },
    {
      name: "shared-no-fastify",
      comment: "shared спільний для всіх шарів, тому без HTTP",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/http/|node_modules/fastify" },
    },
    {
      name: "services-know-no-http",
      severity: "error",
      from: { path: "\\.service\\.ts$" },
      to: { path: "^src/http/|node_modules/fastify" },
    },
    {
      name: "no-dev-deps-in-src",
      severity: "error",
      from: { path: "^src/" },
      to: { dependencyTypes: ["npm-dev"] },
    },
    {
      name: "no-orphans",
      severity: "warn",
      from: { orphan: true, path: "^src/" },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
  },
};
