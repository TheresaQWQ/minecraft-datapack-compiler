export interface TsmcConfig {
  entry: string;

  namespace: string;

  description: string;

  packName: string;

  prefix?: string;

  output?: string;

  format?: string;
}

export interface TsmcConfigInPackageJson {
  tsmc?: Partial<TsmcConfig>;
}
