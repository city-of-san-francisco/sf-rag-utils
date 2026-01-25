import { createServer, Server as HttpServer } from 'node:http';
import express, { Express, Request, Response, NextFunction } from 'express';
import { postgraphile } from 'postgraphile';
import { PostGraphileAmberPreset } from 'postgraphile/presets/amber';
import { makePgService } from 'postgraphile/adaptors/pg';
import { grafserv } from 'postgraphile/grafserv/express/v4';
import { LRUCache } from 'lru-cache';
import type { GraphileConfig } from 'graphile-config';

const ONE_HOUR_MS = 1000 * 60 * 60;

export interface TenantConfig {
  connectionString: string;
  schemas: string[];
  anonRole?: string;
  roleName?: string;
}

export interface CachedInstance {
  pgl: ReturnType<typeof postgraphile>;
  serv: ReturnType<typeof grafserv>;
  handler: Express;
  httpServer: HttpServer;
  createdAt: number;
}

export interface ServerOptions {
  port?: number;
  host?: string;
  maxCachedInstances?: number;
  cacheTtlMs?: number;
  resolveTenant: (req: Request) => Promise<TenantConfig | null>;
}

export class GraphileServer {
  private app: Express;
  private httpServer: HttpServer | null = null;
  private cache: LRUCache<string, CachedInstance>;
  private options: Required<ServerOptions>;

  constructor(options: ServerOptions) {
    this.options = {
      port: options.port ?? 5433,
      host: options.host ?? '0.0.0.0',
      maxCachedInstances: options.maxCachedInstances ?? 15,
      cacheTtlMs: options.cacheTtlMs ?? ONE_HOUR_MS * 24,
      resolveTenant: options.resolveTenant,
    };

    this.cache = new LRUCache<string, CachedInstance>({
      max: this.options.maxCachedInstances,
      ttl: this.options.cacheTtlMs,
      dispose: async (instance, key) => {
        console.log(`[cache] Disposing PostGraphile instance: ${key}`);
        await instance.pgl.release();
      },
    });

    this.app = express();
    this.setupMiddleware();
  }

  private setupMiddleware(): void {
    this.app.get('/healthz', (_req, res) => {
      res.status(200).send('ok');
    });

    this.app.use(this.tenantMiddleware.bind(this));
  }

  private async tenantMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const tenantConfig = await this.options.resolveTenant(req);

      if (!tenantConfig) {
        res.status(404).json({ error: 'Tenant not found' });
        return;
      }

      const cacheKey = this.getCacheKey(tenantConfig);
      let instance = this.cache.get(cacheKey);

      if (!instance) {
        console.log(`[cache] Creating new PostGraphile instance: ${cacheKey}`);
        instance = await this.createInstance(tenantConfig);
        this.cache.set(cacheKey, instance);
      }

      instance.handler(req, res, next);
    } catch (error) {
      console.error('[tenant] Error resolving tenant:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  private getCacheKey(config: TenantConfig): string {
    return `${config.connectionString}:${config.schemas.join(',')}`;
  }

  private async createInstance(config: TenantConfig): Promise<CachedInstance> {
    const preset: GraphileConfig.Preset = {
      extends: [PostGraphileAmberPreset],
      pgServices: [
        makePgService({
          connectionString: config.connectionString,
          schemas: config.schemas,
        }),
      ],
      grafserv: {
        graphqlPath: '/graphql',
        graphiqlPath: '/graphiql',
        websockets: false,
      },
      grafast: {
        explain: process.env.NODE_ENV === 'development',
        context: (ctx) => {
          const req = (ctx as { node?: { req?: Request } }).node?.req;
          return {
            pgSettings: {
              role: config.anonRole ?? 'anon',
              ...(req?.headers['x-user-id']
                ? { 'jwt.claims.user_id': req.headers['x-user-id'] as string }
                : {}),
            },
          };
        },
      },
    };

    const pgl = postgraphile(preset);
    const serv = pgl.createServ(grafserv);

    const handler = express();
    const httpServer = createServer(handler);
    await serv.addTo(handler, httpServer);

    return {
      pgl,
      serv,
      handler,
      httpServer,
      createdAt: Date.now(),
    };
  }

  async start(): Promise<HttpServer> {
    const { port, host } = this.options;

    this.httpServer = createServer(this.app);

    this.httpServer.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use`);
      } else {
        console.error('Server error:', err);
      }
    });

    return new Promise((resolve) => {
      this.httpServer!.listen(port, host, () => {
        console.log(`PostGraphile v5 server listening at http://${host}:${port}`);
        resolve(this.httpServer!);
      });
    });
  }

  async stop(): Promise<void> {
    console.log('[server] Shutting down...');

    for (const [key, instance] of this.cache.entries()) {
      console.log(`[cache] Releasing instance: ${key}`);
      await instance.pgl.release();
    }
    this.cache.clear();

    if (this.httpServer?.listening) {
      await new Promise<void>((resolve) => {
        this.httpServer!.close(() => resolve());
      });
    }

    console.log('[server] Shutdown complete');
  }

  getApp(): Express {
    return this.app;
  }

  getCacheStats(): { size: number; max: number } {
    return {
      size: this.cache.size,
      max: this.options.maxCachedInstances,
    };
  }
}
