import {
  overviewTrip,
  overviewSegment,
  overviewBooking,
  overviewTask,
} from "./trip-overview";
export const batch02Trip = {
  ...overviewTrip,
  name: "A week in France",
  theme: "City Break",
  shared: false,
  lifecycle: "upcoming" as const,
};
export const batch02OtherTrip = {
  ...batch02Trip,
  id: "66666666-6666-4666-8666-666666666666",
  name: "Another saved journey",
  start_date: "2027-06-01",
  end_date: "2027-06-05",
};
export const batch02Segments = [
  overviewSegment({
    id: "paris",
    title: "Paris",
    location_id: "geo:FR:paris",
    latitude: 48.8566,
    longitude: 2.3522,
    start_date: "2027-05-01",
    end_date: "2027-05-04",
    position: 0,
  }),
  overviewSegment({
    id: "lyon",
    title: "Lyon",
    location_id: "geo:FR:lyon",
    latitude: 45.764,
    longitude: 4.8357,
    start_date: "2027-05-04",
    end_date: "2027-05-10",
    position: 1,
  }),
];
export const batch02Bookings = [
  {
    ...overviewBooking({
      title: "Maison des Berges",
      location_id: "geo:FR:lyon",
      latitude: 45.76,
      longitude: 4.84,
      start_date: "2027-05-04",
      end_date: "2027-05-10",
    }),
    payment_due_date: "2027-04-25",
  },
  overviewBooking({
    id: "77777777-7777-4777-8777-777777777777",
    title: "Paris museum visit",
    category: "activity",
    start_date: "2027-05-02",
    end_date: "2027-05-02",
    local_time: "10:00",
    payment_status: "paid",
  }),
];
export const batch02Tasks = [
  overviewTask({
    title: "Payment: Maison des Berges",
    category: "Payments",
    booking_id: batch02Bookings[0].id,
    due_date: "2027-04-25",
  }),
];
