// @vitest-environment jsdom
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  toggle: vi.fn<(form: FormData) => Promise<void>>(async () => {}),
  decide: vi.fn<(form: FormData) => Promise<void>>(async () => {}),
}));
vi.mock("../components/share-trip", () => ({
  ShareTrip: () => <button>Share</button>,
}));
vi.mock("../lib/access", () => ({ access: mocks.access }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
vi.mock("../app/essentials-actions", () => ({
  toggleEssential: mocks.toggle,
  saveEssential: vi.fn(),
  deleteEssential: vi.fn(),
}));
vi.mock("../app/intelligence-actions", () => ({ decideFinding: mocks.decide }));
import { emptyPersonalPrep } from "../lib/personal-prep";
import { TripDashboard } from "../components/trip-overview";
import {
  duringNow,
  duringTrip,
  duringSegments,
  duringBooking,
} from "./fixtures/during-trip";
import {
  completedNow,
  completedTrip,
  completedSegments,
  completedData,
} from "./fixtures/completed-trip";
import {
  overviewTrip as trip,
  overviewNow as now,
  overviewSegment,
  overviewTask,
  overviewBooking,
} from "./fixtures/trip-overview";

let tables: Record<string, unknown[]>;
let failed: Set<string>;
let reads: [string, string, unknown][];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  failed = new Set();
  reads = [];
  tables = {
    personal_trip_prep: [{ revision: 0, state: emptyPersonalPrep() }],
    bookings: [overviewBooking()],
    prep_tasks: [overviewTask()],
    packing_lists: [],
    packing_items: [],
    booking_attachments: [],
    budget_allocations: [],
    expenses: [],
    budget_settings: [],
    trip_check_findings: [],
    finding_decisions: [],
  };
  mocks.access.mockResolvedValue({
    user: { id: "current-uploader" },
    db: {
      from: (table: string) => {
        const query = {
          select: (fields: string) => {
            reads.push([table, "select", fields]);
            return query;
          },
          eq: (key: string, value: unknown) => {
            reads.push([table, key, value]);
            return query;
          },
          maybeSingle: async () => ({
            data: tables[table]?.[0] || null,
            error: failed.has(table) ? { code: "FAILED_READ" } : null,
          }),
          then: (resolve: (value: unknown) => unknown) =>
            Promise.resolve({
              data: tables[table] || [],
              error: failed.has(table) ? { code: "FAILED_READ" } : null,
            }).then(resolve),
        };
        return query;
      },
    },
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("shows only the approved upcoming countdown, map and compact Prep preview",async()=>{render(await TripDashboard({trip,segments:[overviewSegment()],role:"owner"}));expect(screen.getByRole("heading",{name:"Before you go"})).toBeTruthy();expect(screen.getAllByText(/days to go/)).toHaveLength(1);expect(screen.getByText("Your adventure · saved places")).toBeTruthy();expect(screen.queryByRole("heading",{name:trip.name})).toBeNull();expect(screen.queryByRole("heading",{name:"Up next"})).toBeNull();expect(screen.queryByRole("navigation",{name:"Trip overview sections"})).toBeNull();expect(mocks.toggle).not.toHaveBeenCalled();expect(mocks.decide).not.toHaveBeenCalled();});
it("loads only the current account's personal Prep and keeps file metadata out of upcoming Overview",async()=>{render(await TripDashboard({trip,segments:[],role:"owner"}));expect(reads).toContainEqual(["personal_trip_prep","user_id","current-uploader"]);expect(reads.some(r=>r[0]==="booking_attachments")).toBe(false);expect(reads.filter(r=>r[1]==="trip_id").every(r=>r[2]===trip.id)).toBe(true);});
it("preserves preparation without performing any mutations on render",async()=>{render(await TripDashboard({trip,segments:[],role:"viewer"}));expect(screen.getByRole("link",{name:"See more →"}).getAttribute("href")).toContain("view=prep");expect(screen.queryByRole("link",{name:"Edit trip"})).toBeNull();expect(mocks.toggle).not.toHaveBeenCalled();expect(mocks.decide).not.toHaveBeenCalled();});
it("reports failed reads without inferring missing bookings",async()=>{failed.add("bookings");failed.add("personal_trip_prep");render(await TripDashboard({trip,segments:[],role:"owner"}));expect(screen.getByText("Saved reservations couldn’t be loaded.")).toBeTruthy();expect(screen.queryByText("Check your stay plans")).toBeNull();});
it("handles unknown dates without fabricated countdowns or invalid numbers",async()=>{const {container}=render(await TripDashboard({trip:{...trip,start_date:"",end_date:"",travelers:0},segments:[],role:"owner"}));expect(screen.getByText("Travel dates not saved")).toBeTruthy();expect(screen.queryByText(/days to go/)).toBeNull();expect(container.textContent).not.toMatch(/NaN|Invalid Date/);});
it("renders the complete real active day and canonical booking links",async()=>{vi.setSystemTime(duringNow);tables.bookings=[duringBooking()];render(await TripDashboard({trip:duringTrip,segments:duringSegments,role:"owner"}));expect(screen.getByRole("heading",{name:"Today"})).toBeTruthy();expect(screen.getByText("My saved afternoon booking")).toBeTruthy();expect(screen.getByRole("link",{name:"View My saved afternoon booking"}).getAttribute("href")).toContain("view=bookings&edit="+duringBooking().id);expect(screen.getByRole("link",{name:"Open itinerary"}).getAttribute("href")).toContain("view=itinerary&day=2027-05-03");expect(screen.queryByRole("button",{name:"Mark done"})).toBeNull();expect(reads.filter(r=>r[1]==="trip_id").every(r=>r[2]===trip.id)).toBe(true);});
it("keeps empty active days honest and preserves viewer restrictions",async()=>{vi.setSystemTime(duringNow);tables.bookings=[];render(await TripDashboard({trip:duringTrip,segments:[],role:"viewer"}));expect(screen.getByText("No plans? No problem.")).toBeTruthy();expect(screen.getByRole("link",{name:/Explore your map/})).toBeTruthy();expect(screen.queryByRole("link",{name:"Add an activity"})).toBeNull();expect(screen.queryByRole("button",{name:/^Add .* to today/})).toBeNull();});
it("does not present a failed booking read as a completely free day",async()=>{vi.setSystemTime(duringNow);failed.add("bookings");render(await TripDashboard({trip:duringTrip,segments:[],role:"owner"}));expect(screen.queryByText("No plans? No problem.")).toBeNull();expect(screen.getByText(/Bookings could not be loaded/)).toBeTruthy();});
it.each(["owner","editor","viewer"] as const)("keeps completed Overview compact and historical data scoped for %s",async role=>{vi.setSystemTime(completedNow);const data=completedData();tables.bookings=data.bookings!;tables.expenses=data.expenses!;tables.budget_allocations=data.allocations!;render(await TripDashboard({trip:completedTrip,segments:completedSegments,role}));expect(screen.getByRole("heading",{name:"Another adventure in the books."})).toBeTruthy();expect(screen.getByRole("heading",{name:"Itinerary"})).toBeTruthy();expect(screen.getByRole("heading",{name:"Bookings"})).toBeTruthy();expect(screen.queryByText(/days to go/)).toBeNull();for(const name of ["Budget","Documents","Trip actions"])expect(screen.queryByRole("link",{name})).toBeNull();expect(screen.queryByRole("button",{name:/Mark done|Delete|Dismiss/})).toBeNull();expect(reads.filter(r=>r[1]==="trip_id").every(r=>r[2]===completedTrip.id)).toBe(true);expect(reads).toContainEqual(["booking_attachments","owner_id","current-uploader"]);expect(mocks.toggle).not.toHaveBeenCalled();expect(mocks.decide).not.toHaveBeenCalled();});
