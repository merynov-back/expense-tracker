export type Config = {
  port: number;
  host: string;
  gitSha: string;
  databaseUrl: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 3100),
    host: env.HOST ?? "0.0.0.0",
    gitSha: env.RENDER_GIT_COMMIT || env.GIT_SHA || "dev",
    databaseUrl: env.DATABASE_URL ?? "",
  };
}
