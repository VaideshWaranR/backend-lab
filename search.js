import http from "k6/http";

export const options = {
  vus: 20, duration: "20s",
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
};

export default function () {
  const n = Math.floor(Math.random() * 1000000) + 1;
  http.get(`http://localhost:8000/search?name=item-${n}`);
}