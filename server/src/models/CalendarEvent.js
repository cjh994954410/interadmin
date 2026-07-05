const mongoose = require("mongoose");

const calendarEventSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    period: { type: String, enum: ["AM", "PM"], required: true },
    type: { type: String, required: true },
    person: { type: [String], default: [] },
    label: { type: String, required: true },
    customer: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

calendarEventSchema.index({ date: 1 });

module.exports = mongoose.model("CalendarEvent", calendarEventSchema);
