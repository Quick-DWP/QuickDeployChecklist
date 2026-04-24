type AppConfig = {
  api: {
    base_url: string;
  };
  auth: {
    azure_ad: {
      enabled: boolean;
      tenant_id: string;
      client_id: string;
    };
  };
};

const DEFAULT_CONFIG: AppConfig = {
  api: {
    base_url: '',
  },
  auth: {
    azure_ad: {
      enabled: false,
      tenant_id: '',
      client_id: '',
    },
  },
};

let cachedConfig: AppConfig | null = null;

const normalizeBaseUrl = (value: string | undefined | null): string => {
  const raw = (value || '').trim();
  if (!raw) {
    return '';
  }
  return raw.replace(/\/+$/, '');
};

const parseConfig = (raw: unknown): AppConfig => {
  const obj = raw as {
    api?: { base_url?: string };
    auth?: { azure_ad?: { enabled?: boolean; tenant_id?: string; client_id?: string } };
  };
  return {
    api: {
      base_url: normalizeBaseUrl(obj?.api?.base_url),
    },
    auth: {
      azure_ad: {
        enabled: obj?.auth?.azure_ad?.enabled === true,
        tenant_id: String(obj?.auth?.azure_ad?.tenant_id || '').trim(),
        client_id: String(obj?.auth?.azure_ad?.client_id || '').trim(),
      },
    },
  };
};

const loadConfigFrom = async (path: string): Promise<AppConfig> => {
  const response = await fetch(path, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Failed to load ${path}`);
  }
  const json = await response.json();
  return parseConfig(json);
};

export const initAppConfig = async (): Promise<void> => {
  if (cachedConfig) {
    return;
  }

  try {
    cachedConfig = await loadConfigFrom('/config.json');
  } catch {
    try {
      cachedConfig = await loadConfigFrom('/config.example.json');
    } catch {
      cachedConfig = { ...DEFAULT_CONFIG };
    }
  }
};

export const getAppConfig = (): AppConfig => {
  if (!cachedConfig) {
    return { ...DEFAULT_CONFIG };
  }
  return cachedConfig;
};

export const getAzureAdConfig = () => {
  const azure = getAppConfig().auth.azure_ad;
  const isConfigured = Boolean(azure.enabled && azure.tenant_id && azure.client_id);

  return {
    ...azure,
    isConfigured,
  };
};

export const apiUrl = (path: string): string => {
  if (!path.startsWith('/')) {
    throw new Error(`apiUrl path must start with '/': ${path}`);
  }

  const baseUrl = getAppConfig().api.base_url;
  return baseUrl ? `${baseUrl}${path}` : path;
};
