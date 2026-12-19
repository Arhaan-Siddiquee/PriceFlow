import PropTypes from "prop-types";
export default function StockPages({ market }) {
  const { page, pages, total, changePage } = market;
  if (!total) return null;
  return (
    <div>
      <button disabled={page <= 1} onClick={() => changePage(page - 1)}>
        Previous
      </button>
      {" · " + total + " listings · " + page + " / " + pages + " · "}
      <button disabled={page >= pages} onClick={() => changePage(page + 1)}>
        Next
      </button>
    </div>
  );
}

StockPages.propTypes = {
  market: PropTypes.object,
};
