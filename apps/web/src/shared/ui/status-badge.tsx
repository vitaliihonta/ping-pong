const labels = {
  open: "Open",
  ended: "Ended",
  in_progress: "Live",
  finished: "Finished",
  abandoned: "Abandoned",
};

export function StatusBadge({ status }: { status: keyof typeof labels }) {
  return (
    <span className="uchiha-status" data-status={status}>
      {labels[status]}
    </span>
  );
}
