// "Overdue by 18d" / "Due today" / "Due in 3d"
export const dueText = (daysLeft) => {
  if (daysLeft === null || daysLeft === undefined) return "No data";
  if (daysLeft < 0) return `Overdue by ${-daysLeft}d`;
  if (daysLeft === 0) return "Due today";
  return `Due in ${daysLeft}d`;
};