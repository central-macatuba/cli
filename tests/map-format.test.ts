import { describe, expect, it } from "vitest";
import { API_COMMANDS, API_CONTRACT_VERSION } from "../src/generated/api-operations.js";
import { normalizeMapVerifyQuery } from "../src/commands/api.js";

describe("mapa verificar formato (contract 1.2.0, SDK 0.1.2)", () => {
  it("catalogs formato as optional enum 2d|3d|360 without default", () => {
    expect(API_CONTRACT_VERSION).toBe("1.2.0");
    const operation = API_COMMANDS.find((item) => item.operationId === "mapa_verificar");
    const formato = operation?.parameters.find((parameter) => parameter.name === "formato");
    expect(formato).toMatchObject({ in: "query", required: false, type: "string", enum: ["2d", "3d", "360"] });
    expect(formato).not.toHaveProperty("default");
  });

  it("keeps each formato with tipo=mapas and passes queries without formato through", () => {
    for (const formato of ["2d", "3d", "360"]) {
      expect(normalizeMapVerifyQuery({ tipo: "mapas", formato })).toEqual({ tipo: "mapas", formato });
    }
    expect(normalizeMapVerifyQuery({ tipo: "mapas" })).toEqual({ tipo: "mapas" });
    expect(normalizeMapVerifyQuery({ page: 2 })).toEqual({ page: 2 });
  });

  it("rejects formato without tipo=mapas and unknown values instead of letting the API answer 400", () => {
    expect(() => normalizeMapVerifyQuery({ formato: "3d" })).toThrow(/--type mapas/);
    expect(() => normalizeMapVerifyQuery({ tipo: "pontos", formato: "360" })).toThrow(/--type mapas/);
    expect(() => normalizeMapVerifyQuery({ tipo: "mapas", formato: "4d" })).toThrow(/--format deve ser 2d, 3d ou 360/);
  });
});
