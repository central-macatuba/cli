/**
 * Status público via SDK oficial `@centralmacatuba/status` (pin exato).
 * A leitura/agregação (Upptime + WebSocket Monitor) vive na SDK; aqui ficam
 * só os helpers P2P específicos da CLI, que não foram para a SDK de propósito.
 */
export {
  filterServices,
  isMcraftUpptimeSite,
  isMonitorStatusDocument,
  overallServiceState,
  parseUpptimeHistory,
  parseUpptimeSites,
  type MonitorFetchOptions,
  type MonitorService,
  type MonitorStatusDocument,
  type PublicServiceStatus,
  type ServiceState,
  type StatusFetchOptions,
  type StatusGroup,
  type UpptimeSite,
} from "@centralmacatuba/status";

import {
  fetchMonitorDocument as fetchMonitorDocumentSdk,
  fetchMonitorServices as fetchMonitorServicesSdk,
  fetchUpptimeServices as fetchUpptimeServicesSdk,
  type MonitorFetchOptions,
  type PublicServiceStatus,
  type StatusFetchOptions,
  type StatusGroup,
} from "@centralmacatuba/status";
import { createDebugFetch } from "../core/logger.js";

/**
 * Status/monitor reads go through the SDK with a debug-logging fetch
 * (host+path, status, duration; never query/headers/body). A caller-provided
 * fetch is wrapped, not replaced.
 */
export function fetchUpptimeServices(group: StatusGroup, options: StatusFetchOptions = {}): Promise<PublicServiceStatus[]> {
  return fetchUpptimeServicesSdk(group, { ...options, fetch: createDebugFetch("status", options.fetch) });
}

export function fetchMonitorServices(options: MonitorFetchOptions = {}): Promise<PublicServiceStatus[]> {
  return fetchMonitorServicesSdk({ ...options, fetch: createDebugFetch("monitor", options.fetch) });
}

export function fetchMonitorDocument<T>(
  name: "status" | "history" | "incidents",
  validate?: (document: unknown) => boolean,
  options: MonitorFetchOptions = {},
): Promise<T> {
  return fetchMonitorDocumentSdk<T>(name, validate, { ...options, fetch: createDebugFetch("monitor", options.fetch) });
}

export function unknownP2PRelayServices(reason: string): PublicServiceStatus[] {
  return ["mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp"].map((id) => ({
    id, name: id, state: "unknown", url: "https://websocket.centralmacatuba.qzz.io",
    source: "WebSocket Monitor", checkedAt: null, stateSince: null, stale: true, responseTimeMs: null, reason,
  }));
}

export function completeP2PRelayServices(services: PublicServiceStatus[], reason: string): PublicServiceStatus[] {
  const expected = ["mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp"];
  const selected = selectP2PRelayServices(services);
  const byId = new Map(selected.map((service) => [service.id, service]));
  const missing = unknownP2PRelayServices(reason);
  return expected.map((id) => byId.get(id) ?? missing.find((service) => service.id === id)!);
}

export function selectP2PRelayServices(services: PublicServiceStatus[]): PublicServiceStatus[] {
  return services.filter((service) => /p2p|eaglercraft.*(?:relay|wisp)|(?:relay|wisp).*eaglercraft/i.test(
    `${service.id} ${service.name} ${service.url}`,
  ));
}
