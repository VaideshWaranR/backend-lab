import http from "k6/http";
import { check } from "k6";

export const options = {
  vus: 100,
  duration: "20s",
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
};

export default function () {
  const id = Math.floor(Math.random() * 1000) + 1;

  const res = http.get(`http://localhost:8000/items/${id}`);
  check(res, {
    "status 200": (r) => r.status === 200,
  });
}