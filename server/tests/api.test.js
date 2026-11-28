const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');
const { pool } = require('../config/db');

let server;
let baseUrl;

// Send JSON HTTP requests to the test server
async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

describe('TaskHive Backend API Integration Tests (Phase 1 & Phase 2)', () => {
  // Start Express on an ephemeral port before running tests
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  // Close HTTP server and PostgreSQL pool after tests complete
  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('verifies root overview and PostgreSQL health check', async () => {
    const rootRes = await request('/');
    assert.equal(rootRes.status, 200);
    assert.equal(rootRes.body.success, true);
    assert.equal(rootRes.body.endpoints.taskStats, '/api/tasks/stats');

    const { status, body } = await request('/api/health');
    assert.equal(status, 200);
    assert.equal(body.status, 'healthy');
    assert.equal(body.database, 'connected');
  });

  it('lists seeded users and seeded tasks with assigned user and progress fields', async () => {
    const usersRes = await request('/api/users');
    assert.equal(usersRes.status, 200);
    assert.equal(usersRes.body.success, true);
    assert.ok(usersRes.body.data.length >= 2);

    const tasksRes = await request('/api/tasks');
    assert.equal(tasksRes.status, 200);
    assert.equal(tasksRes.body.success, true);
    if (tasksRes.body.data.length > 0) {
      assert.ok('assigned_to' in tasksRes.body.data[0]);
      assert.ok('assigned_user_name' in tasksRes.body.data[0]);
      assert.ok('assigned_user_id' in tasksRes.body.data[0]);
      assert.ok('progress' in tasksRes.body.data[0]);
    }
  });

  it('completes full Phase 1 task CRUD workflow and cleans up test record', async () => {
    const usersRes = await request('/api/users');
    const firstUser = usersRes.body.data[0];
    let createdId = null;

    try {
      const createRes = await request('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Integration Test Task',
          description: 'Testing Express and PostgreSQL CRUD flow',
          due_date: '2026-12-01',
          priority: 'High',
          status: 'To Do',
          assigned_user_id: firstUser.id,
        }),
      });
      assert.equal(createRes.status, 201);
      assert.equal(createRes.body.data.title, 'Integration Test Task');
      assert.equal(createRes.body.data.assigned_to, firstUser.name);
      assert.equal(createRes.body.data.progress, 0);
      createdId = createRes.body.data.id;

      const getRes = await request(`/api/tasks/${createdId}`);
      assert.equal(getRes.status, 200);
      assert.equal(getRes.body.data.id, createdId);

      const putRes = await request(`/api/tasks/${createdId}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: 'Updated Integration Test Task',
          priority: 'Medium',
        }),
      });
      assert.equal(putRes.status, 200);
      assert.equal(putRes.body.data.title, 'Updated Integration Test Task');
      assert.equal(putRes.body.data.priority, 'Medium');

      const patchRes = await request(`/api/tasks/${createdId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Completed' }),
      });
      assert.equal(patchRes.status, 200);
      assert.equal(patchRes.body.data.status, 'Completed');
      assert.equal(patchRes.body.data.progress, 100);

      const deleteRes = await request(`/api/tasks/${createdId}`, { method: 'DELETE' });
      assert.equal(deleteRes.status, 200);
      createdId = null;

      const missingRes = await request(`/api/tasks/${getRes.body.data.id}`);
      assert.equal(missingRes.status, 404);
    } finally {
      if (createdId) {
        await request(`/api/tasks/${createdId}`, { method: 'DELETE' });
      }
    }
  });

  it('filters and sorts tasks using Phase 2 query options', async () => {
    const usersRes = await request('/api/users');
    const [userA, userB] = usersRes.body.data;
    const tag = `p2filter-${Date.now()}`;
    const createdIds = [];

    try {
      const payloads = [
        {
          title: `${tag} Alpha`,
          description: 'Overdue high priority task',
          due_date: '2025-01-10',
          priority: 'High',
          status: 'To Do',
          assigned_user_id: userB.id,
        },
        {
          title: `${tag} Beta`,
          description: 'Upcoming low priority task',
          due_date: '2027-06-15',
          priority: 'Low',
          status: 'In Progress',
          assigned_user_id: userA.id,
        },
        {
          title: `${tag} Gamma`,
          description: 'Completed medium priority task',
          due_date: '2027-03-20',
          priority: 'Medium',
          status: 'Completed',
          assigned_user_id: userA.id,
        },
      ];

      for (const payload of payloads) {
        const res = await request('/api/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        assert.equal(res.status, 201);
        createdIds.push(res.body.data.id);
      }

      // Filter by exact due date
      const dueDateRes = await request(`/api/tasks?search=${tag}&dueDate=2027-06-15`);
      assert.equal(dueDateRes.status, 200);
      assert.equal(dueDateRes.body.count, 1);
      assert.equal(dueDateRes.body.data[0].title, `${tag} Beta`);

      // Filter by overdue status
      const overdueRes = await request(`/api/tasks?search=${tag}&due_status=overdue`);
      assert.equal(overdueRes.status, 200);
      assert.equal(overdueRes.body.count, 1);
      assert.equal(overdueRes.body.data[0].title, `${tag} Alpha`);

      // Filter by upcoming status
      const upcomingRes = await request(`/api/tasks?search=${tag}&due_status=upcoming`);
      assert.equal(upcomingRes.status, 200);
      assert.equal(upcomingRes.body.count, 1);
      assert.equal(upcomingRes.body.data[0].title, `${tag} Beta`);

      // Filter by multiple priorities
      const multiPriorityRes = await request(`/api/tasks?search=${tag}&priority=High,Medium`);
      assert.equal(multiPriorityRes.status, 200);
      assert.equal(multiPriorityRes.body.count, 2);

      // Filter by assigned user email
      const userEmailRes = await request(`/api/tasks?search=${tag}&assignedUser=${encodeURIComponent(userB.email)}`);
      assert.equal(userEmailRes.status, 200);
      assert.equal(userEmailRes.body.count, 1);
      assert.equal(userEmailRes.body.data[0].assigned_user_id, userB.id);

      // Sort by dueDate ascending
      const sortDateRes = await request(`/api/tasks?search=${tag}&sortBy=dueDate`);
      assert.equal(sortDateRes.status, 200);
      assert.deepEqual(
        sortDateRes.body.data.map((t) => t.title),
        [`${tag} Alpha`, `${tag} Gamma`, `${tag} Beta`]
      );

      // Sort by priority ascending (High -> Medium -> Low)
      const sortPriorityRes = await request(`/api/tasks?search=${tag}&sortBy=priority`);
      assert.equal(sortPriorityRes.status, 200);
      assert.deepEqual(
        sortPriorityRes.body.data.map((t) => t.priority),
        ['High', 'Medium', 'Low']
      );

      // Sort by priority descending (Low -> Medium -> High)
      const sortPriorityDescRes = await request(`/api/tasks?search=${tag}&sortBy=priority&sortOrder=desc`);
      assert.equal(sortPriorityDescRes.status, 200);
      assert.deepEqual(
        sortPriorityDescRes.body.data.map((t) => t.priority),
        ['Low', 'Medium', 'High']
      );

      // Sort by assignedUser ascending
      const sortUserRes = await request(`/api/tasks?search=${tag}&sortBy=assignedUser`);
      assert.equal(sortUserRes.status, 200);
      const names = sortUserRes.body.data.map((t) => t.assigned_to.toLowerCase());
      const expectedNames = [...names].sort((a, b) => a.localeCompare(b));
      assert.deepEqual(names, expectedNames);
    } finally {
      for (const id of createdIds) {
        await request(`/api/tasks/${id}`, { method: 'DELETE' });
      }
    }
  });

  it('assigns tasks to users and updates task status and progress', async () => {
    const usersRes = await request('/api/users');
    const [userA, userB] = usersRes.body.data;
    let taskId = null;

    try {
      const createRes = await request('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Phase 2 Assignment and Progress Task',
          description: 'Testing assign and status endpoints',
          due_date: '2027-01-15',
          priority: 'High',
          status: 'To Do',
          assigned_user_id: userA.id,
        }),
      });
      assert.equal(createRes.status, 201);
      taskId = createRes.body.data.id;

      // Reassign by user ID
      const assignByIdRes = await request(`/api/tasks/${taskId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ assigned_user_id: userB.id }),
      });
      assert.equal(assignByIdRes.status, 200);
      assert.equal(assignByIdRes.body.data.assigned_user_id, userB.id);
      assert.equal(assignByIdRes.body.data.assigned_to, userB.name);

      // Reassign by user email
      const assignByEmailRes = await request(`/api/tasks/${taskId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ assignedUser: userA.email }),
      });
      assert.equal(assignByEmailRes.status, 200);
      assert.equal(assignByEmailRes.body.data.assigned_user_id, userA.id);

      // Update status to In Progress
      const statusRes = await request(`/api/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'In Progress' }),
      });
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.body.data.status, 'In Progress');
      assert.equal(statusRes.body.data.progress, 50);

      // Update via numeric progress to Completed
      const progressRes = await request(`/api/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ progress: 100 }),
      });
      assert.equal(progressRes.status, 200);
      assert.equal(progressRes.body.data.status, 'Completed');
      assert.equal(progressRes.body.data.progress, 100);
    } finally {
      if (taskId) {
        await request(`/api/tasks/${taskId}`, { method: 'DELETE' });
      }
    }
  });

  it('returns accurate dashboard task stats as tasks change', async () => {
    const usersRes = await request('/api/users');
    const firstUserId = usersRes.body.data[0].id;
    let taskId = null;

    const initialStatsRes = await request('/api/tasks/stats');
    assert.equal(initialStatsRes.status, 200);
    assert.equal(initialStatsRes.body.success, true);
    const beforeStats = initialStatsRes.body.data;

    try {
      // Create an overdue incomplete task
      const createRes = await request('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Overdue Stats Test Task',
          due_date: '2025-01-01',
          priority: 'High',
          status: 'To Do',
          assigned_user_id: firstUserId,
        }),
      });
      assert.equal(createRes.status, 201);
      taskId = createRes.body.data.id;

      const afterCreateRes = await request('/api/tasks/stats');
      assert.equal(afterCreateRes.status, 200);
      assert.equal(afterCreateRes.body.data.total, beforeStats.total + 1);
      assert.equal(afterCreateRes.body.data.overdue, beforeStats.overdue + 1);
      assert.equal(afterCreateRes.body.data.todo, beforeStats.todo + 1);

      // Mark task as Completed and verify overdue decreases while completed increases
      const completeRes = await request(`/api/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Completed' }),
      });
      assert.equal(completeRes.status, 200);

      const afterCompleteRes = await request('/api/tasks/stats');
      assert.equal(afterCompleteRes.status, 200);
      assert.equal(afterCompleteRes.body.data.total, beforeStats.total + 1);
      assert.equal(afterCompleteRes.body.data.overdue, beforeStats.overdue);
      assert.equal(afterCompleteRes.body.data.completed, beforeStats.completed + 1);

      // Filter stats by assigned_user_id
      const userStatsRes = await request(`/api/tasks/stats?assigned_user_id=${firstUserId}`);
      assert.equal(userStatsRes.status, 200);
      assert.ok(userStatsRes.body.data.total >= 1);
    } finally {
      if (taskId) {
        await request(`/api/tasks/${taskId}`, { method: 'DELETE' });
      }
    }
  });

  it('rejects invalid Phase 1 and Phase 2 inputs with proper HTTP errors', async () => {
    const tasksRes = await request('/api/tasks');
    const existingTaskId = tasksRes.body.data[0]?.id || 1;

    // Phase 1 validation errors
    const emptyTitle = await request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: '', due_date: '2026-12-01', assigned_user_id: 1 }),
    });
    assert.equal(emptyTitle.status, 400);

    const invalidDate = await request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Valid', due_date: '2026-02-30', assigned_user_id: 1 }),
    });
    assert.equal(invalidDate.status, 400);

    const invalidPriority = await request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Valid', due_date: '2026-12-01', priority: 'Urgent', assigned_user_id: 1 }),
    });
    assert.equal(invalidPriority.status, 400);

    const invalidStatus = await request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Valid', due_date: '2026-12-01', status: 'Archived', assigned_user_id: 1 }),
    });
    assert.equal(invalidStatus.status, 400);

    const unknownUser = await request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Valid', due_date: '2026-12-01', assigned_user_id: 999999 }),
    });
    assert.equal(unknownUser.status, 400);

    const badId = await request('/api/tasks/abc');
    assert.equal(badId.status, 400);

    const emptyUpdate = await request(`/api/tasks/${existingTaskId}`, {
      method: 'PUT',
      body: JSON.stringify({}),
    });
    assert.equal(emptyUpdate.status, 400);

    const badJson = await request('/api/tasks', {
      method: 'POST',
      body: '{bad json',
    });
    assert.equal(badJson.status, 400);

    const unknownRoute = await request('/api/nonexistent');
    assert.equal(unknownRoute.status, 404);

    // Phase 2 filter and sort validation errors
    const invalidFilter = await request('/api/tasks?status=Unknown');
    assert.equal(invalidFilter.status, 400);

    const invalidPriorityFilter = await request('/api/tasks?priority=High,Critical');
    assert.equal(invalidPriorityFilter.status, 400);

    const invalidDueDateFilter = await request('/api/tasks?dueDate=2026-02-30');
    assert.equal(invalidDueDateFilter.status, 400);

    const invalidDueStatusFilter = await request('/api/tasks?due_status=expired');
    assert.equal(invalidDueStatusFilter.status, 400);

    const invalidSortBy = await request('/api/tasks?sortBy=drop_table');
    assert.equal(invalidSortBy.status, 400);

    const invalidSortOrder = await request('/api/tasks?sortBy=dueDate&sortOrder=sideways');
    assert.equal(invalidSortOrder.status, 400);

    const invalidStatsUser = await request('/api/tasks/stats?assigned_user_id=abc');
    assert.equal(invalidStatsUser.status, 400);

    // Phase 2 assign and status endpoint validation errors
    const missingAssignUser = await request(`/api/tasks/${existingTaskId}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
    assert.equal(missingAssignUser.status, 400);

    const unknownAssignUser = await request(`/api/tasks/${existingTaskId}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ assigned_user_id: 999999 }),
    });
    assert.equal(unknownAssignUser.status, 400);

    const assignMissingTask = await request('/api/tasks/999999/assign', {
      method: 'PATCH',
      body: JSON.stringify({ assigned_user_id: 1 }),
    });
    assert.equal(assignMissingTask.status, 404);

    const missingStatus = await request(`/api/tasks/${existingTaskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
    assert.equal(missingStatus.status, 400);

    const badProgress = await request(`/api/tasks/${existingTaskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ progress: 150 }),
    });
    assert.equal(badProgress.status, 400);

    const blankProgress = await request(`/api/tasks/${existingTaskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ progress: '' }),
    });
    assert.equal(blankProgress.status, 400);

    const overflowId = await request('/api/tasks/999999999999');
    assert.equal(overflowId.status, 400);

    const conflictingStatusProgress = await request(`/api/tasks/${existingTaskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'To Do', progress: 100 }),
    });
    assert.equal(conflictingStatusProgress.status, 400);

    const statusMissingTask = await request('/api/tasks/999999/status', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Completed' }),
    });
    assert.equal(statusMissingTask.status, 404);
  });

  it('handles user creation, duplicate email conflicts, and deletion cleanup', async () => {
    const email = `temp.test.${Date.now()}@example.com`;
    const createUserRes = await request('/api/users', {
      method: 'POST',
      body: JSON.stringify({ name: 'Temp User', email }),
    });
    assert.equal(createUserRes.status, 201);
    const tempUserId = createUserRes.body.data.id;

    // Duplicate email should return 409 Conflict
    const dupRes = await request('/api/users', {
      method: 'POST',
      body: JSON.stringify({ name: 'Dup User', email }),
    });
    assert.equal(dupRes.status, 409);

    // Clean up temporary user
    const deleteRes = await request(`/api/users/${tempUserId}`, { method: 'DELETE' });
    assert.equal(deleteRes.status, 200);
  });
});
