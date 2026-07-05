const request = require("supertest");

// We need the Express app without starting the server
// The app exports the express instance indirectly via app.listen
// For testing, we'll use the running server
const BASE = "http://localhost:3000";
const api = request(BASE);

describe("Auth API", () => {
  let token;

  it("POST /api/auth/login succeeds with valid credentials", async () => {
    const res = await api
      .post("/api/auth/login")
      .send({ username: "admin", password: "Admin@2026" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).toBeDefined();
    expect(res.body.user.username).toBe("admin");
    token = res.body.token;
  });

  it("POST /api/auth/login fails with wrong password", async () => {
    const res = await api
      .post("/api/auth/login")
      .send({ username: "admin", password: "wrong" });
    expect(res.status).toBe(401);
  });

  it("GET /api/auth/me returns user info", async () => {
    const res = await api
      .get("/api/auth/me")
      .set("Authorization", "Bearer " + token);
    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
  });

  it("GET /api/auth/me fails without token", async () => {
    const res = await api.get("/api/auth/me");
    expect(res.status).toBe(401);
  });
});
