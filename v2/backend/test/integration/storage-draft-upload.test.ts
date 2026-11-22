import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { AssetEntity } from "../../src/database/entities/asset.entity";
import { ObjectStore } from "../../src/storage/object-store/object-store";
import { addWorkspaceRole } from "../support/fixtures/add-workspace-role";
import { createProjectFixture } from "../support/fixtures/create-project-fixture";
import { createWorkspaceMember } from "../support/fixtures/create-workspace-member";
import {
  PUBLIC_OBJECT_BASE,
  stubStorageEnv,
} from "../support/fixtures/storage-env";
import { PNG_BYTES, postForm, uploadForm } from "../support/fixtures/storage-files";
import { InMemoryObjectStore } from "../support/in-memory-object-store";
import { readErrorBody } from "../support/read-error-body";
import { resetTestDatabase } from "../support/reset-test-database";
import { createTestApp, type TestApp } from "../support/test-app";

// Ported from tests/api-integration/staged-upload-permissions.test.ts and
// the upload half of staged-task-attachments.test.ts. Staging and
// finalizing are one multipart request now, so an upload is recorded as a
// claimable `draft` straight away. Claiming drafts on task creation belongs
// to the task module.
describe("API integration: staged task attachments", () => {
  const store = new InMemoryObjectStore();
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp({ overrides: [[ObjectStore, store]] });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetTestDatabase(app.dataSource);
    store.reset();
    stubStorageEnv();
    vi.stubEnv("KANEO_API_URL", "http://kaneo.test:1337");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  function stage(projectId: string, init?: RequestInit) {
    return app.request(
      `/api/task/draft-upload/${projectId}`,
      init ??
        postForm(
          uploadForm({ bytes: PNG_BYTES, type: "image/png", name: "image.png" }),
        ),
    );
  }

  it("stores a draft attachment at its public URL without creating a task", async () => {
    const { user, workspace } = await createWorkspaceMember(app.db);
    const { project } = await createProjectFixture(app.db, {
      workspaceId: workspace.id,
    });
    app.auth.signIn(user);

    const response = await stage(project.id);

    expect(response.status).toBe(200);
    const payload = (await response.json()) as { id: string; url: string };
    const asset = await app.db.findOneByOrFail(AssetEntity, { id: payload.id });
    expect(asset).toMatchObject({
      workspaceId: workspace.id,
      projectId: project.id,
      taskId: null,
      surface: "draft",
      kind: "image",
      filename: "image.png",
      mimeType: "image/png",
      size: PNG_BYTES.length,
      createdBy: user.id,
    });
    expect(asset.objectKey).toMatch(
      new RegExp(
        `^workspace/${workspace.id}/project/${project.id}/task/draft-${user.id}/descriptions/image-\\d+-${payload.id}\\.png$`,
      ),
    );
    expect(payload.url).toBe(`${PUBLIC_OBJECT_BASE}/${asset.objectKey}`);
    expect(store.objects.get(asset.objectKey)).toMatchObject({
      contentType: "image/png",
      contentDisposition: `inline; filename="image.png"; filename*=UTF-8''image.png`,
      cacheControl: "public, max-age=31536000, immutable",
    });
    expect(await app.db.query("SELECT 1 FROM task")).toEqual([]);

    const download = await app.request(`/api/asset/${payload.id}`);
    expect(download.status).toBe(200);
  });

  it("rejects staged uploads without task creation permission before reading the file", async () => {
    const { user, workspace } = await createWorkspaceMember(app.db, {
      role: "draft-reader",
    });
    await addWorkspaceRole(app.db, workspace.id, "draft-reader", {
      task: ["read"],
    });
    const { project } = await createProjectFixture(app.db, {
      workspaceId: workspace.id,
    });
    app.auth.signIn(user);
    const put = vi.spyOn(store, "put");

    const response = await stage(project.id);

    expect(response.status).toBe(403);
    expect(put).not.toHaveBeenCalled();
    expect(await app.db.find(AssetEntity)).toEqual([]);
  });

  it("refuses the previous JSON presign request with 415", async () => {
    const { user, workspace } = await createWorkspaceMember(app.db, {
      role: "owner",
    });
    const { project } = await createProjectFixture(app.db, {
      workspaceId: workspace.id,
    });
    app.auth.signIn(user);

    const response = await stage(project.id, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "private.png",
        contentType: "image/png",
        size: 12,
        surface: "description",
      }),
    });

    expect(response.status).toBe(415);
    expect(store.objects.size).toBe(0);
  });

  it("claims a draft its public URL links to when the task is created", async () => {
    const { user, workspace } = await createWorkspaceMember(app.db);
    const { project } = await createProjectFixture(app.db, {
      workspaceId: workspace.id,
    });
    app.auth.signIn(user);
    const linked = (await (await stage(project.id)).json()) as {
      id: string;
      url: string;
    };
    const unlinked = (await (await stage(project.id)).json()) as { id: string };
    const description = `<p>Spec</p><img src="${linked.url}" alt="spec">`;

    const response = await app.request(`/api/task/${project.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "With attachment",
        description,
        priority: "low",
        status: "to-do",
        draftAssetIds: [linked.id, unlinked.id],
      }),
    });

    expect(response.status).toBe(200);
    const task = (await response.json()) as { id: string; description: string };
    expect(task.description).toBe(description);
    const claimed = await app.db.findOneByOrFail(AssetEntity, { id: linked.id });
    expect(claimed).toMatchObject({ taskId: task.id, surface: "description" });
    expect(linked.url).toBe(`${PUBLIC_OBJECT_BASE}/${claimed.objectKey}`);
    expect(
      await app.db.findOneByOrFail(AssetEntity, { id: unlinked.id }),
    ).toMatchObject({ taskId: null, surface: "draft" });
  });

  it("answers 404 for an unknown project", async () => {
    const { user } = await createWorkspaceMember(app.db);
    app.auth.signIn(user);

    const response = await stage("missing-project");

    expect(response.status).toBe(404);
    expect(await readErrorBody(response)).toMatchObject({
      message: "Project not found",
    });
  });

  it("rejects an empty file", async () => {
    const { user, workspace } = await createWorkspaceMember(app.db);
    const { project } = await createProjectFixture(app.db, {
      workspaceId: workspace.id,
    });
    app.auth.signIn(user);

    const response = await stage(
      project.id,
      postForm(
        uploadForm({ bytes: new Uint8Array(), type: "image/png", name: "x.png" }),
      ),
    );

    expect(response.status).toBe(400);
    expect(await readErrorBody(response)).toMatchObject({
      message: "Upload size must be a positive safe integer.",
    });
  });
});
