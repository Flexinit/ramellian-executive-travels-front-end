import net from 'node:net';

/**
 * `npm run dev` with more than one backend (the office one moves between addresses): `DEV_API_PROXY_TARGET` lists
 * them, comma-separated, in order of preference, e.g. `http://10.221.82.246:8090,http://192.168.8.9:8090`.
 *
 * The dev server forwards `/api`, `/uploads` and Swagger (`/swagger-ui`, `/v3/api-docs`) to the first one that
 * answers, so the browser only ever talks to the dev server and the backend's CORS rules never come into play. It
 * checks at startup and every 15 seconds, and straight away when a request fails, and moves to another backend when
 * the one in use stops answering, or back to a preferred one once it's up again. Each switch is printed in the terminal.
 * The `Origin` header is dropped on the way: the backend refuses any request carrying an origin it doesn't list.
 * Production does the same in the host Nginx (deploy/nginx/ramellian-locations.conf).
 */

/** The backends listed in `value` (comma-separated), without trailing slashes. */
export function parseTargets(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/** Whether something is listening at the target's host and port (a TCP connect, nothing is downloaded). */
export function isReachable(target, timeoutMs = 1500) {
  return new Promise((resolve) => {
    let url;
    try {
      url = new URL(target);
    } catch {
      resolve(false);
      return;
    }
    const port = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
    const socket = net.connect({ host: url.hostname, port });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/** The first target, in the listed order, that answers — or null when none does. All are checked at once. */
export async function pickTarget(targets, probe = isReachable) {
  const up = await Promise.all(targets.map((t) => probe(t)));
  const i = up.indexOf(true);
  return i === -1 ? null : targets[i];
}

/**
 * `{ proxy, plugin }`: `proxy` for `server.proxy` (undefined when no backend is listed), and the plugin that keeps it
 * pointed at a backend that answers.
 */
export function devBackend(value, { intervalMs = 15000, probe = isReachable, log = console } = {}) {
  const targets = parseTargets(value);
  if (!targets.length) return { proxy: undefined, plugin: { name: 'dev-backend' } };

  let checking = null;
  let down = false;

  // One options object for every route: Vite's proxy reads `target` from it on each request, so changing it here
  // switches every route at once.
  const route = {
    target: targets[0],
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'));
      proxy.on('error', () => check('a request failed'));
    },
  };

  function check(reason) {
    if (checking) return checking;
    checking = pickTarget(targets, probe)
      .then((next) => {
        if (!next) {
          if (!down) log.warn(`[dev-backend] no backend is answering (${targets.join(', ')}). Still using ${route.target}; checking again.`);
          down = true;
          return route.target;
        }
        if (next !== route.target || down || reason === 'startup') {
          log.info(`[dev-backend] ${reason}: using ${next}${next !== route.target ? ` (was ${route.target})` : ''}`);
          route.target = next;
        }
        down = false;
        return next;
      })
      .finally(() => {
        checking = null;
      });
    return checking;
  }

  const plugin = {
    name: 'dev-backend',
    apply: 'serve',
    configureServer(server) {
      log.info(`[dev-backend] backends, in order of preference: ${targets.join(', ')}`);
      check('startup');
      const timer = setInterval(() => check('scheduled check'), intervalMs);
      timer.unref?.();
      server.httpServer?.on('close', () => clearInterval(timer));
    },
  };

  return {
    proxy: { '/api': route, '/uploads': route, '/swagger-ui': route, '/v3/api-docs': route },
    plugin,
    // For tests: which backend is in use, and a way to check now.
    current: () => route.target,
    check,
  };
}
