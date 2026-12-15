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
      name: "no-sql-outside-repos",
      severity: "error",
      from: { path: "(\\.routes\\.ts|\\.service\\.ts|^src/http/.*|^src/shared/.*)$" },
      to: { path: "^src/db/|node_modules/postgres" },
    },
    {
      name: "routes-not-to-repos",
      severity: "error",
      from: { path: "\\.routes\\.ts$" },
      to: { path: "\\.repo\\.ts$" },
    },
    {
      name: "no-dev-deps-in-src",
      severity: "error",
      from: { path: "^src/" },
      to: { dependencyTypes: ["npm-dev"] },
    },
    {
      name: "lib-knows-no-app",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^src/" },
    },
    {
      name: "lib-has-no-runtime-deps",
      severity: "error",
      from: { path: "^packages/expense-core/src/" },
      to: { path: "node_modules|^packages/(?!expense-core/src/)" },
    },
    {
      name: "app-uses-lib-entry-only",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^packages/[^/]+/src/" },
    },
    {
      name: "only-expenses-module-uses-lib",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/modules/expenses/" },
      to: { path: "^packages/|@expense-tracker/" },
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
