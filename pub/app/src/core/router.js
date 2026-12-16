const routes = new Map();

export function registerRoute(path, definition) {
  routes.set(path, definition);
}

export function getRoute(path) {
  return routes.get(path) || routes.get("/dashboard");
}

export function getRoutes() {
  return [...routes.entries()].map(([path, definition]) => ({ path, ...definition }));
}
