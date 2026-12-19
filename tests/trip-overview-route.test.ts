import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { Children, isValidElement, type ReactNode } from "react";
const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  role: vi.fn(),
  dashboard: vi.fn(() => null),
}));
vi.mock("../lib/access", () => ({ access: mocks.access }));
vi.mock("../lib/trip-role", () => ({ tripRole: mocks.role }));
vi.mock("../components/trip-overview", () => ({
  TripDashboard: mocks.dashboard,
}));
import Hub from "../app/trips/[id]/page";
import { TripEdit } from "../components/trip-edit";
import { SegmentForm } from "../components/forms";
import {
  overviewTrip as trip,
  overviewNow as now,
  overviewSegment,
} from "./fixtures/trip-overview";
let current: typeof trip | null;
let reads: string[];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  current = trip;
  reads = [];
  mocks.role.mockResolvedValue("owner");
  mocks.access.mockResolvedValue({
    user: { id: "owner" },
    db: {
      rpc: async () => ({ data: 1, error: null }),
      from: (table: string) => {
        reads.push(table);
        const query = {
          select: () => query,
          eq: () => query,
          order: () => query,
          maybeSingle: async () => ({
            data: table === "trips" ? current : { layout: [] },
            error: null,
          }),
          then: (resolve: (value: unknown) => unknown) =>
            Promise.resolve({ data: [overviewSegment()], error: null }).then(
              resolve,
            ),
        };
        return query;
      },
    },
  });
});
const route=(query:Record<string,string>={})=>Hub({params:Promise.resolve({id:trip.id}),searchParams:Promise.resolve(query)});
function find(node:ReactNode,type:unknown): {props:Record<string,unknown>}|null{if(!isValidElement<{children?:ReactNode}>(node))return null;if(node.type===type)return node as {props:Record<string,unknown>};for(const child of Children.toArray(node.props.children)){const found=find(child,type);if(found)return found;}return null;}
afterEach(()=>{vi.clearAllMocks();vi.useRealTimers();});
it("redirects retired screens and preserves meaningful booking, day and editor context",async()=>{
 for(const [query,target] of [
 [{view:"budget"},"view=bookings"],[{view:"documents"},"view=bookings"],[{view:"ideas"},"view=itinerary&explore=1"],[{view:"research"},"view=prep"],[{view:"places"},"view=map"],[{view:"offline"},"view=hub"],[{view:"check"},"view=prep"],
 [{view:"import",edit:"saved",day:"2027-05-03"},"view=bookings&day=2027-05-03&edit=saved"],[{view:"stays",edit:"saved"},"view=bookings&category=accommodation&edit=saved"],
 [{view:"destinations",edit:"stop"},"view=hub&panel=edit&destination=stop"],[{view:"settings"},"view=hub&panel=edit"],[{view:"people"},"view=hub&panel=share"],[{view:"add",kind:"activity"},"view=itinerary&plan=new&kind=activity"],[{view:"prep",group:"reminders",edit:"task"},"view=prep&group=shared&edit=task"],[{view:"retired"},"view=hub"]] as [Record<string,string>,string][]){await expect(route(query)).rejects.toMatchObject({digest:expect.stringContaining(`;/trips/${trip.id}?${target};`)});}
});
it("renders only canonical trip sections and never reads legacy hub preferences",async()=>{for(const view of ["hub","more","map","itinerary","bookings","prep","packing"])await route({view});expect(reads).not.toContain("trip_hub_preferences");});
it("uses authorized live trip data and role for every Overview lifecycle",async()=>{mocks.role.mockResolvedValue("viewer");for(const date of [now,new Date("2027-05-03"),new Date("2027-06-01")]){vi.setSystemTime(date);const page=await route({day:"2027-05-03"});expect(page.type).toBe(mocks.dashboard);expect(page.props).toMatchObject({trip,role:"viewer",day:"2027-05-03"});}});
it("preserves inaccessible-trip and private-draft boundaries",async()=>{current=null;await expect(route()).rejects.toThrow();expect(mocks.dashboard).not.toHaveBeenCalled();current={...trip,owner_id:"owner",creation_state:"draft"};await expect(route()).rejects.toThrow("NEXT_REDIRECT");expect(mocks.role).not.toHaveBeenCalled();current={...trip,owner_id:"other",creation_state:"draft"};await expect(route()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");});
it("keeps personal and shared Prep records reachable through canonical routes",async()=>{const {Preparation}=await import("../components/preparation");expect((await route({view:"prep"})).type).toBe(Preparation);expect((await route({view:"packing"})).props.tab).toBe("packing");expect((await route({view:"prep",group:"shared",edit:"task"})).type).not.toBe(Preparation);await expect(route({view:"prep",edit:"task"})).rejects.toThrow("NEXT_REDIRECT");});
it("permits owner/editor trip editing through the modal while retaining owner-only deletion",async()=>{for(const role of ["owner","editor"]){mocks.role.mockResolvedValue(role);const page=await route({view:"more",panel:"edit"});expect(find(page,TripEdit)?.props).toMatchObject({trip,embedded:true,canDelete:role==="owner"});}mocks.role.mockResolvedValue("viewer");await expect(route({view:"settings"})).rejects.toThrow("NEXT_REDIRECT");await expect(route({view:"more",panel:"edit"})).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");});
it("keeps original planning forms reachable from old transport/activity links after trip completion",async()=>{vi.setSystemTime(new Date("2027-06-01"));mocks.role.mockResolvedValue("editor");await expect(route({view:"add",kind:"activity"})).rejects.toThrow("NEXT_REDIRECT");expect(find(await route({view:"itinerary",plan:"new",kind:"transport"}),SegmentForm)).toBeTruthy();});
it("routes booking creation and existing edits to the same component for authorized editors",async()=>{const {BookingBudget}=await import("../components/booking-budget");for(const role of ["owner","editor","viewer"]){mocks.role.mockResolvedValue(role);for(const edit of ["new","saved"]){expect(find(await route({view:"bookings",edit}),BookingBudget)?.props).toMatchObject({view:"bookings",canEdit:role!=="viewer",edit});}}});
it("handles unknown dates through Overview without invoking retired hubs",async()=>{for(const change of [{start_date:""},{end_date:""},{timezone:"Invalid/Zone"}]){current={...trip,...change};expect((await route()).type).toBe(mocks.dashboard);}});
