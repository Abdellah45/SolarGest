import { useMemo, useState } from "react";
import { MdArrowDownward, MdArrowUpward, MdChevronLeft, MdChevronRight, MdSearch, MdSwapVert } from "react-icons/md";
import { fr } from "../../i18n/fr";
import EmptyState from "./EmptyState";
import "./DataTable.css";

export default function DataTable({
  columns,
  rows,
  rowKey = (row) => row.id,
  searchable = false,
  searchPlaceholder = `${fr.common.rechercher}...`,
  searchFilter,
  toolbarExtra,
  pageSize = 8,
  emptyTitle = fr.common.aucuneDonnee,
  emptyDescription,
}) {
  const [query, setQuery] = useState("");
  const [sortConfig, setSortConfig] = useState(null);
  const [page, setPage] = useState(1);

  const filteredRows = useMemo(() => {
    if (!searchable || !query.trim()) return rows;
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (searchFilter) return searchFilter(row, q);
      return columns.some((col) => {
        const raw = col.sortValue ? col.sortValue(row) : row[col.key];
        return raw !== null && raw !== undefined && String(raw).toLowerCase().includes(q);
      });
    });
  }, [rows, searchable, query, searchFilter, columns]);

  const sortedRows = useMemo(() => {
    if (!sortConfig) return filteredRows;
    const col = columns.find((c) => c.key === sortConfig.key);
    if (!col) return filteredRows;

    return [...filteredRows].sort((a, b) => {
      const valA = col.sortValue ? col.sortValue(a) : a[col.key];
      const valB = col.sortValue ? col.sortValue(b) : b[col.key];
      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      const cmp =
        typeof valA === "number" && typeof valB === "number"
          ? valA - valB
          : String(valA).localeCompare(String(valB), "fr", { numeric: true });
      return sortConfig.direction === "asc" ? cmp : -cmp;
    });
  }, [filteredRows, sortConfig, columns]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, safePage, pageSize]);

  function handleSort(key) {
    setPage(1);
    setSortConfig((prev) => {
      if (!prev || prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return null;
    });
  }

  return (
    <div>
      {(searchable || toolbarExtra) && (
        <div className="sg-toolbar">
          <div className="sg-toolbar-filters">
            {searchable && (
              <div className="sg-search-box">
                <MdSearch size={18} aria-hidden="true" />
                <input
                  type="search"
                  className="sg-input"
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            )}
            {toolbarExtra}
          </div>
        </div>
      )}

      {pagedRows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <>
          <div className="sg-table-wrap">
            <table className="sg-table">
              <thead>
                <tr>
                  {columns.map((col) => {
                    const isSorted = sortConfig?.key === col.key;
                    return (
                      <th
                        key={col.key}
                        className={col.sortable ? "sg-sortable" : undefined}
                        onClick={col.sortable ? () => handleSort(col.key) : undefined}
                        style={col.headerStyle}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          {col.label}
                          {col.sortable &&
                            (isSorted ? (
                              sortConfig.direction === "asc" ? (
                                <MdArrowUpward size={14} aria-hidden="true" />
                              ) : (
                                <MdArrowDownward size={14} aria-hidden="true" />
                              )
                            ) : (
                              <MdSwapVert size={14} style={{ opacity: 0.45 }} aria-hidden="true" />
                            ))}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((row) => (
                  <tr key={rowKey(row)}>
                    {columns.map((col) => (
                      <td key={col.key} style={col.cellStyle}>
                        {col.render ? col.render(row) : row[col.key] ?? "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {sortedRows.length > pageSize && (
            <div className="sg-pagination">
              <span>
                Affichage de {(safePage - 1) * pageSize + 1} à{" "}
                {Math.min(safePage * pageSize, sortedRows.length)} sur {sortedRows.length}
              </span>
              <div className="sg-pagination-pages">
                <button
                  type="button"
                  className="sg-page-btn"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="Page précédente"
                >
                  <MdChevronLeft size={18} />
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`sg-page-btn ${pageNum === safePage ? "active" : ""}`}
                    onClick={() => setPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  className="sg-page-btn"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Page suivante"
                >
                  <MdChevronRight size={18} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
