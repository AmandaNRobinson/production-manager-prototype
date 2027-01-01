"use client";

import { useMemo, useState } from "react";
import type { MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import Select from "@/components/Select";
import DepartmentPill from "@/components/DepartmentPill";
import DocumentForm from "@/components/DocumentForm";
import { IconDocument, IconLock, IconPencil, IconTrash } from "@/components/icons";
import {
  useAppState,
  useCurrentPerson,
  canCreateDocuments,
  documentDepartments,
  inDepartment,
  departmentPillStyle,
  defaultOwnDepartmentFilter,
  privateDocAudience,
  permissionDescription,
  timeAgo,
} from "@/lib/state";
import { useDelete } from "@/lib/useDelete";
import { usePreference } from "@/lib/usePreference";
import type { ProductionDocument } from "@/lib/types";
import styles from "./page.module.css";

export default function DocumentsPage() {
  const { state } = useAppState();
  const { deleteDocument, isDeleting, deleteError } = useDelete();
  const currentPerson = useCurrentPerson();
  const departmentOptions = ["All departments", ...documentDepartments(state)];
  const [department, setDepartment] = usePreference(
    "documents:department",
    defaultOwnDepartmentFilter(currentPerson),
    departmentOptions
  );
  const [showForm, setShowForm] = useState(false);
  const router = useRouter();

  function handleDelete(e: MouseEvent, doc: ProductionDocument) {
    e.preventDefault();
    e.stopPropagation();
    if (!isDeleting(doc.id)) deleteDocument(doc.id, doc.title); // it asks first
  }

  function handleEdit(e: MouseEvent, doc: ProductionDocument) {
    e.preventDefault();
    e.stopPropagation();
    router.push(`/documents/${doc.id}?edit=1`);
  }

  const documents = useMemo(
    () =>
      state.documents.filter((d) => inDepartment(d.department, department)),
    [state.documents, department]
  );

  return (
    <PageShell page="Documents">
      <PageHeader
        title="Documents"
        subtitle="Shared and private production records, organized by department."
        action={
          canCreateDocuments(currentPerson) && (
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>
              + New document
            </button>
          )
        }
      />

      <div className={styles.listCard}>
        <div className={styles.listHead}>
          <h2>All documents</h2>
          <div className={styles.headActions}>
            <Select
              label="Filter by department"
              small
              value={department}
              options={departmentOptions}
              onChange={setDepartment}
            />
            <span className={styles.meta}>Shared with the production</span>
          </div>
        </div>
        {deleteError && (
          <p className="error-message" role="alert">
            {deleteError}
          </p>
        )}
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
                <DepartmentPill department={doc.department} />
                {doc.publicPermission === "none" && (
                  <span
                    className={styles.lockIcon}
                    title={`Private — only visible to ${privateDocAudience(doc.department)}`}
                  >
                    <IconLock width={13} height={13} />
                  </span>
                )}
              </div>
              <div className={styles.actionsCol}>
                {doc.canEdit && (
                  <>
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
                  </>
                )}
              </div>
            </div>
            <div className={styles.meta}>
              {isDeleting(doc.id)
                ? "Deleting…"
                : `${doc.entries.length} entries · ${permissionDescription(doc.publicPermission)} · Edited ${timeAgo(doc.lastEdited)}`}
            </div>
          </Link>
        ))}
      </div>

      {showForm && <DocumentForm onClose={() => setShowForm(false)} />}
    </PageShell>
  );
}
