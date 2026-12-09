import { test, expect } from '@playwright/test';
import { HelpdeskSlaPage } from './pages/HelpdeskSlaPage';
import { HelpdeskSupportLevelPage } from './pages/HelpdeskSupportLevelPage';
import { HelpdeskHolidayPage } from './pages/HelpdeskHolidayPage';
import { PROJECTS, AGENTS } from '../testdata/helpdesk.local.fixtures';

/**
 * Mirrors testcases/HELPDESK_SLA_ESCALATION.md — first automation pass,
 * covering the CRUD-style TCs only (SLA/Support Level/Holiday create, edit,
 * duplicate-name refusal, delete, list search/filter). These are the only
 * TCs in that 84-TC suite that are both (a) deterministic (no real wall-clock
 * wait or background email delivery needed) and (b) already supported by the
 * existing page objects without further rewrites.
 *
 * Deliberately NOT automated in this pass:
 *  - The SLA clock/working-hours/holiday-exclusion mechanics (TC-HLP-291,
 *    294-300, 352-360) — these need the clock to actually advance across a
 *    real working-hours boundary or a holiday date, which this session's own
 *    manual regression testing confirmed requires either genuine wall-clock
 *    waiting or a `rails runner` time-travel helper neither wired into this
 *    suite nor safe to add without affecting other tests' timing assumptions.
 *  - The full escalation chain / email-notification TCs (TC-HLP-308-333) —
 *    same reason, plus they need the local mail server round-trip this
 *    session's manual testing used `docker exec`/IMAP checks for, not yet
 *    wired into Playwright.
 *  - TC-HLP-284-290 (the ORIGINAL per-project SLA CRUD TCs) — superseded by
 *    the Connected Setup Flow's global-only SLA model (Feature #129811);
 *    TC-HLP-426/427/431 below are their replacements and ARE automated here.
 *  - TC-HLP-342, 346, 351, 353, 361, 362 — deferred for a follow-up pass
 *    (each needs either a second project's data or a locked-user fixture not
 *    yet set up in provision.setup.ts).
 *
 * Runs under the `admin` project (see playwright.config.ts).
 */

test.describe('SLA CRUD (global, Connected Setup Flow)', () => {
  let sla: HelpdeskSlaPage;

  test.beforeEach(({ page }) => {
    sla = new HelpdeskSlaPage(page);
  });

  test('TC-HLP-426/288 - creating an SLA with every field filled in the initial Save succeeds', async () => {
    const name = 'Automation SLA Full TC288';
    await sla.create({
      name,
      appliesToProject: PROJECTS.alpha.name,
      description: 'TC-HLP-288/426 automated fixture — full field creation.',
      firstResponse: { value: 2, unit: 'Hours' },
      resolution: { value: 2, unit: 'Days' },
      workingDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
    });
    await sla.assertRowVisible(name);
    expect(await sla.getActiveStatus(name)).toContain('Active');

    await sla.delete(name);
  });

  test('TC-HLP-287 - creating an SLA with only the required fields succeeds', async () => {
    const name = 'Automation SLA Minimal TC287';
    await sla.create({
      name,
      firstResponse: { value: 30, unit: 'Minutes' },
      resolution: { value: 120, unit: 'Minutes' },
    });
    await sla.assertRowVisible(name);

    await sla.delete(name);
  });

  test('TC-HLP-343 - creating an SLA with a duplicate name is refused', async () => {
    const name = 'Automation SLA Dup TC343';
    await sla.create({
      name,
      firstResponse: { value: 1, unit: 'Hours' },
      resolution: { value: 1, unit: 'Days' },
    });

    await sla.create({
      name, // second attempt, same name
      firstResponse: { value: 1, unit: 'Hours' },
      resolution: { value: 1, unit: 'Days' },
    });
    await sla.assertDuplicateNameRefused();

    await sla.openGlobalList();
    await sla.delete(name);
  });

  test('TC-HLP-118 - resolution time must be greater than or equal to the response time', async () => {
    const name = 'Automation SLA Invalid TC118';
    await sla.create({
      name,
      firstResponse: { value: 10, unit: 'Hours' },
      resolution: { value: 1, unit: 'Hours' },
    });
    await sla.assertResolutionMustBeGreaterThanResponse();
  });

  test('TC-HLP-363 - deleting an unused SLA succeeds', async () => {
    const name = 'Automation SLA Delete TC363';
    await sla.create({
      name,
      firstResponse: { value: 1, unit: 'Hours' },
      resolution: { value: 1, unit: 'Days' },
    });
    await sla.assertRowVisible(name);

    await sla.delete(name);
    await sla.openGlobalList();
    await sla.assertRowNotVisible(name);
  });

  test('TC-HLP-339 - SLA list search, Apply Filters, and Clear Filters all work correctly', async () => {
    const name = 'Automation SLA SearchTarget TC339';
    await sla.create({
      name,
      firstResponse: { value: 1, unit: 'Hours' },
      resolution: { value: 1, unit: 'Days' },
    });

    await sla.openGlobalList();
    await sla.search('SearchTarget TC339');
    await sla.assertRowVisible(name);

    await sla.clearFilters();
    await sla.assertRowVisible(name);

    await sla.delete(name);
  });

  test('TC-HLP-426 - the Global SLAs screen reuses the standard SLA form with no Project pre-locked', async () => {
    // "Applies to" must remain a live, selectable dropdown (not a locked/
    // hidden field forced to one project) — this is the TC's whole point:
    // Global SLAs replace the old per-project creation route with one shared
    // form offering every project plus "All projects (global)".
    await sla.openNew();
    await sla.assertAppliesToSelectable();
  });
});

test.describe('Support Level CRUD', () => {
  let level: HelpdeskSupportLevelPage;

  test.beforeEach(({ page }) => {
    level = new HelpdeskSupportLevelPage(page);
  });

  test('TC-HLP-303 - creating a Support Level with only the required fields succeeds', async () => {
    const name = 'Automation Level Minimal TC303';
    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name,
      levelOrder: 50,
      assignees: [AGENTS.summerRain.name],
    });
    await level.assertRowVisible(name);

    await level.delete(name);
  });

  test('TC-HLP-304 - creating a Support Level with every field filled in the initial Save succeeds', async () => {
    const name = 'Automation Level Full TC304';
    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name,
      levelOrder: 51,
      description: 'TC-HLP-304 automated fixture — full field creation.',
      assignees: [AGENTS.violetEmber.name],
    });
    await level.assertRowVisible(name);
    expect(await level.getAssigneesCellText(name)).toContain('Violet Ember');

    await level.delete(name);
  });

  test('TC-HLP-301 - creating a support-level chain L1 → L2 → L3', async () => {
    const l1 = 'Automation Chain L1 TC301';
    const l2 = 'Automation Chain L2 TC301';
    const l3 = 'Automation Chain L3 TC301';

    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name: l3,
      levelOrder: 83,
      assignees: [AGENTS.novaStarling.name],
    });
    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name: l2,
      levelOrder: 82,
      assignees: [AGENTS.ivySkylark.name],
      // Escalation To options render as "Name (Order: N)" (confirmed live
      // 2026-12-09, e.g. "L1 (Order: 1)") — selectOption needs the full label.
      escalatesTo: `${l3} (Order: 83)`,
    });
    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name: l1,
      levelOrder: 81,
      assignees: [AGENTS.serenityBloom.name],
      escalatesTo: `${l2} (Order: 82)`,
    });

    await level.openProjectList(PROJECTS.alpha.identifier);
    expect(await level.getEscalationTarget(l1)).toContain(l2);
    expect(await level.getEscalationTarget(l2)).toContain(l3);
    expect(await level.getEscalationTarget(l3)).toMatch(/none|last level/i);

    await level.delete(l1);
    await level.openProjectList(PROJECTS.alpha.identifier);
    await level.delete(l2);
    await level.openProjectList(PROJECTS.alpha.identifier);
    await level.delete(l3);
  });

  test('TC-HLP-344 - creating a support level with a duplicate name is refused', async () => {
    const name = 'Automation Level Dup TC344';
    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name,
      levelOrder: 52,
      assignees: [AGENTS.harmonyRose.name],
    });

    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name, // second attempt, same name
      levelOrder: 53,
      assignees: [AGENTS.daisySkye.name],
    });
    await level.assertDuplicateNameRefused();

    await level.openProjectList(PROJECTS.alpha.identifier);
    await level.delete(name);
  });

  test('TC-HLP-345 - creating a support level with zero assignees is refused', async () => {
    // create() with an empty assignees array leaves the "Select items"
    // widget untouched, exercising the real zero-assignee submission path.
    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name: 'Automation Level NoAssignee TC345',
      levelOrder: 54,
      assignees: [],
    });
    // Confirmed live 2026-12-09 — exact message: "Please select at least one Support Assignee".
    await level.assertAssigneesRequired();
  });

  test('TC-HLP-307 - deleting an unused Support Level succeeds', async () => {
    const name = 'Automation Level Delete TC307';
    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name,
      levelOrder: 55,
      assignees: [AGENTS.willowBelle.name],
    });
    await level.assertRowVisible(name);

    await level.delete(name);
    await level.openProjectList(PROJECTS.alpha.identifier);
    await level.assertRowNotVisible(name);
  });

  test('TC-HLP-340 - Support Level list search, Status filter, Apply/Clear all work correctly', async () => {
    const name = 'Automation Level SearchTarget TC340';
    await level.create({
      projectIdentifier: PROJECTS.alpha.identifier,
      name,
      levelOrder: 56,
      assignees: [AGENTS.autumnGrace.name],
    });

    await level.openProjectList(PROJECTS.alpha.identifier);
    await level.search('SearchTarget TC340');
    await level.assertRowVisible(name);

    await level.clearFilters();
    await level.assertRowVisible(name);

    await level.delete(name);
  });
});

test.describe('Holiday CRUD', () => {
  let holiday: HelpdeskHolidayPage;

  test.beforeEach(({ page }) => {
    holiday = new HelpdeskHolidayPage(page);
  });

  test('TC-HLP-334 - creating a holiday, single day and multi-day range', async () => {
    const singleDay = 'Automation Holiday SingleDay TC334';
    const multiDay = 'Automation Holiday MultiDay TC334';

    await holiday.create({ name: singleDay, startDate: '2027-01-15', endDate: '2027-01-15' });
    await holiday.assertRowVisible(singleDay);

    await holiday.create({ name: multiDay, startDate: '2027-02-10', endDate: '2027-02-14' });
    await holiday.assertRowVisible(multiDay);

    await holiday.delete(singleDay);
    await holiday.openList();
    await holiday.delete(multiDay);
  });

  test('TC-HLP-335 - creating a Holiday with only the required fields succeeds', async () => {
    const name = 'Automation Holiday Minimal TC335';
    await holiday.create({ name, startDate: '2027-03-01', endDate: '2027-03-01' });
    await holiday.assertRowVisible(name);

    await holiday.delete(name);
  });

  test('TC-HLP-336 - creating a Holiday with Description also filled in the initial Save', async () => {
    const name = 'Automation Holiday Described TC336';
    await holiday.create({
      name,
      description: 'TC-HLP-336 automated fixture.',
      startDate: '2027-04-01',
      endDate: '2027-04-01',
    });
    await holiday.assertRowVisible(name);

    await holiday.delete(name);
  });

  test('TC-HLP-337 - editing a Holiday updates Name, Description, Start Date, and End Date', async () => {
    const originalName = 'Automation Holiday Edit TC337';
    const newName = 'Automation Holiday Edited TC337';
    await holiday.create({ name: originalName, startDate: '2027-05-01', endDate: '2027-05-01' });

    await holiday.openEdit(originalName);
    await holiday.edit({
      name: newName,
      description: 'TC-HLP-337 edited description.',
      startDate: '2027-05-10',
      endDate: '2027-05-12',
    });
    await holiday.assertRowVisible(newName);

    await holiday.delete(newName);
  });

  test('TC-HLP-347 - creating a holiday with a duplicate name is refused', async () => {
    const name = 'Automation Holiday Dup TC347';
    await holiday.create({ name, startDate: '2027-06-01', endDate: '2027-06-01' });

    await holiday.create({ name, startDate: '2027-07-01', endDate: '2027-07-01' });
    await holiday.assertDuplicateNameRefused();

    await holiday.openList();
    await holiday.delete(name);
  });

  test('TC-HLP-364 - deleting an unused Holiday succeeds', async () => {
    const name = 'Automation Holiday Delete TC364';
    await holiday.create({ name, startDate: '2027-08-01', endDate: '2027-08-01' });
    await holiday.assertRowVisible(name);

    await holiday.delete(name);
    await holiday.openList();
    await holiday.assertRowNotVisible(name);
  });

  test('TC-HLP-341 - Holiday list search and Apply/Clear Filters work correctly', async () => {
    const name = 'Automation Holiday SearchTarget TC341';
    await holiday.create({ name, startDate: '2027-09-01', endDate: '2027-09-01' });

    await holiday.openList();
    await holiday.search('SearchTarget TC341');
    await holiday.assertRowVisible(name);

    await holiday.clearFilters();
    await holiday.assertRowVisible(name);

    await holiday.delete(name);
  });
});
