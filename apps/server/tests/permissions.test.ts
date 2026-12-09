import { describe, expect, it } from "vitest";
import { can, outranks, permissionsFor } from "../src/lib/permissions.js";

describe("can()", () => {
  it("lets every role read, but only OWNER delete a workspace", () => {
    expect(can("VIEWER", "workspace:read")).toBe(true);
    expect(can("OWNER", "workspace:delete")).toBe(true);
    expect(can("ADMIN", "workspace:delete")).toBe(false);
  });

  it("lets members create boards but not viewers", () => {
    expect(can("MEMBER", "board:create")).toBe(true);
    expect(can("VIEWER", "board:create")).toBe(false);
  });

  it("lets members work on cards, but only owners and admins change columns", () => {
    expect(can("MEMBER", "task:update")).toBe(true);
    expect(can("VIEWER", "task:update")).toBe(false);
    expect(can("ADMIN", "column:manage")).toBe(true);
    expect(can("MEMBER", "column:manage")).toBe(false);
  });
});

describe("permissionsFor()", () => {
  it("lists exactly what can() allows", () => {
    expect(permissionsFor("VIEWER")).toEqual(["workspace:read", "member:read", "board:read"]);
    expect(permissionsFor("OWNER")).toContain("workspace:delete");
    expect(permissionsFor("ADMIN")).not.toContain("workspace:delete");
  });
});

describe("outranks()", () => {
  it("orders roles OWNER > ADMIN > MEMBER > VIEWER", () => {
    expect(outranks("OWNER", "ADMIN")).toBe(true);
    expect(outranks("ADMIN", "MEMBER")).toBe(true);
    expect(outranks("MEMBER", "VIEWER")).toBe(true);
  });

  it("is false for equal roles (an admin can't manage another admin)", () => {
    expect(outranks("ADMIN", "ADMIN")).toBe(false);
    expect(outranks("VIEWER", "OWNER")).toBe(false);
  });
});
