import http from "k6/http";
import { Counter } from "k6/metrics";

const slow = new Counter("slow_requests");   // requests over 100 ms

export const options = {
  vus: 100, duration: "30s",
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
};

export default function () {
  const res = http.get("http://localhost:8000/hot");
  if (res.timings.duration > 100) slow.add(1);
}