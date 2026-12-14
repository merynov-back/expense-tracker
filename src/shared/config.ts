export type Config = {
  port: number;
  host: string;
  gitSha: string;
  databaseUrl: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? "0.0.0.0",
    gitSha: env.GIT_SHA ?? "dev",
    databaseUrl: env.DATABASE_URL ?? "",
  };
}
