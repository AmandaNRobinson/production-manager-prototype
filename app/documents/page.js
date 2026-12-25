"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import DocumentForm from "@/components/DocumentForm";
import { IconDocument, IconLock, IconPencil, IconTrash } from "@/components/icons";
import {
  useAppState,
  useCurrentPerson,
  allDepartments,
  departmentPillStyle,
  defaultOwnDepartmentFilter,
  canViewDocument,
  privateDocAudience,
} from "@/lib/state";
import styles from "./page.module.css";

export default function DocumentsPage() {
  const { state, dispatch } = useAppState();
  const currentPerson = useCurrentPerson();
  const [department, setDepartment] = useState(() => defaultOwnDepartmentFilter(currentPerson));
  const [showForm, setShowForm] = useState(false);
  const [editingDocument, setEditingDocument] = useState(null);

  useEffect(() => {
    setDepartment(defaultOwnDepartmentFilter(currentPerson));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPerson.id]);

  function handleDelete(e, doc) {
    e.preventDefault();
    e.stopPropagation();
    if (window.confirm(`Delete "${doc.title}"? This removes all of its entries.`)) {
      dispatch({ type: "DELETE_DOCUMENT", documentId: doc.id });
    }
  }

  function handleEdit(e, doc) {
    e.preventDefault();
    e.stopPropagation();
    setEditingDocument(doc);
  }

  const documents = useMemo(
    () =>
      state.documents
        .filter((d) => canViewDocument(currentPerson, d))
        .filter((d) => department === "All departments" || d.department === department),
    [state.documents, department, currentPerson]
  );

  return (
    <PageShell page="Documents">
      <PageHeader
        title="Documents"
        subtitle="Shared and private production records, organized by department."
        action={
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            + New document
          </button>
        }
      />

      <div className={styles.listCard}>
        <div className={styles.listHead}>
          <h2>All documents</h2>
          <div className={styles.headActions}>
            <select
              className={styles.inlineFilter}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            >
              {allDepartments(state).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <span className={styles.meta}>Shared with the production</span>
          </div>
        </div>
        {documents.map((doc) => (
          <Link href={`/documents/${doc.id}`} key={doc.id} className={styles.row}>
            <div className={styles.topLine}>
              <div
                className={styles.icon}
                style={{ color: departmentPillStyle(doc.department).color }}
              >
                <IconDocument width={17} height={17} />
              </div>
              <div className={styles.title}>{doc.title}</div>
              <div className={styles.tagsCol}>
                <span className="pill" style={departmentPillStyle(doc.department)}>
                  {doc.department}
                </span>
                {doc.visibility === "private" && (
                  <span
                    className={styles.lockIcon}
                    title={`Private — only visible to ${privateDocAudience(doc.department)}`}
                  >
                    <IconLock width={13} height={13} />
                  </span>
                )}
              </div>
              <div className={styles.actionsCol}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={(e) => handleEdit(e, doc)}
                  aria-label={`Edit ${doc.title}`}
                >
                  <IconPencil width={15} height={15} />
                </button>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={(e) => handleDelete(e, doc)}
                  aria-label={`Delete ${doc.title}`}
                >
                  <IconTrash width={15} height={15} />
                </button>
              </div>
            </div>
            <div className={styles.meta}>
              {doc.entries.length} entries ·{" "}
              {doc.visibility === "private" ? "Private document" : "Shared document"}
            </div>
          </Link>
        ))}
      </div>

      {showForm && <DocumentForm onClose={() => setShowForm(false)} />}
      {editingDocument && (
        <DocumentForm editingDocument={editingDocument} onClose={() => setEditingDocument(null)} />
      )}
    </PageShell>
  );
}
