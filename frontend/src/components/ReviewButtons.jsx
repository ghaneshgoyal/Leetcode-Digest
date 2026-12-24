export default function ReviewButtons({ onReview, busy, current }) {
  const options = ['Forgot', 'Okay', 'Solid'];

  return (
    <div className="row">
      {options.map((option) => (
        <button
          key={option}
          className={`btn btn-sm btn-${option.toLowerCase()}`}
          disabled={busy}
          onClick={() => onReview(option)}
          title={`Mark review as ${option}`}
        >
          {option}
          {current === option ? ' •' : ''}
        </button>
      ))}
    </div>
  );
}
