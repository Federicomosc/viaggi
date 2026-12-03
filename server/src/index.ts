import express from "express";

const app = express();
app.use(express.json());

const trips = [
  { id: 1, name: "Weekend a Roma", start: "2027-05-10", end: "2027-05-12" },
];

app.get("/api/trips", (_req, res) => {
  res.json(trips);
});

app.listen(3001, () => console.log("Server su http://localhost:3001"));