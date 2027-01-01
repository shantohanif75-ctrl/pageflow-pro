"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type AccessUser = {
  user_id: string;
  email: string;
  approval_status: "pending" | "approved" | "rejected";
  email_verified_at: string | null;
  created_at: string;
};

type FilterType = "all" | "pending" | "approved" | "rejected";

export default function AdminPage() {
  const router = useRouter();

  const [users, setUsers] = useState<AccessUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterType>("all");
  const [message, setMessage] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data, error } = await supabase.rpc(
        "admin_list_user_access"
      );

      if (error) throw error;

      setUsers((data || []) as AccessUser[]);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load users."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function updateUser(
    userId: string,
    status: "approved" | "rejected"
  ) {
    const actionText = status === "approved" ? "approve" : "reject";

    if (!window.confirm(`Are you sure you want to ${actionText} this user?`)) {
      return;
    }

    setActionId(userId);
    setMessage("");

    try {
      const { data, error } = await supabase.rpc(
        "admin_set_user_access",
        {
          p_user_id: userId,
          p_status: status,
        }
      );

      if (error) throw error;

      if (data !== true) {
        throw new Error("The user status could not be updated.");
      }

      setMessage(
        status === "approved"
          ? "User approved successfully."
          : "User rejected successfully."
      );

      await loadUsers();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update user."
      );
    } finally {
      setActionId(null);
    }
  }

  const counts = useMemo(
    () => ({
      all: users.length,
      pending: users.filter((u) => u.approval_status === "pending").length,
      approved: users.filter((u) => u.approval_status === "approved").length,
      rejected: users.filter((u) => u.approval_status === "rejected").length,
    }),
    [users]
  );

  const filteredUsers = users.filter(
    (user) => filter === "all" || user.approval_status === filter
  );

  function statusStyle(status: string) {
    if (status === "approved") {
      return "bg-green-500/15 text-green-400";
    }

    if (status === "rejected") {
      return "bg-red-500/15 text-red-400";
    }

    return "bg-yellow-500/15 text-yellow-400";
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-white">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-400">
              PAGEFLOW PRO
            </p>
            <h1 className="mt-1 text-3xl font-bold">
              Admin Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Manage user registration and account approvals.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={loadUsers}
              disabled={loading}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              Refresh
            </button>

            <button
              onClick={async () => {
                await supabase.auth.signOut();
                router.replace("/login");
              }}
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-500"
            >
              Logout
            </button>
          </div>
        </header>

        <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {(
            [
              ["all", "Total Users"],
              ["pending", "Pending"],
              ["approved", "Approved"],
              ["rejected", "Rejected"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-2xl border p-4 text-left transition ${
                filter === key
                  ? "border-blue-500 bg-blue-600/10"
                  : "border-slate-800 bg-slate-900 hover:bg-slate-800"
              }`}
            >
              <p className="text-sm text-slate-400">{label}</p>
              <p className="mt-2 text-3xl font-bold">
                {counts[key]}
              </p>
            </button>
          ))}
        </section>

        {message && (
          <div className="mb-5 rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm text-blue-300">
            {message}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-5">
            <div>
              <h2 className="text-lg font-bold">Registered Users</h2>
              <p className="mt-1 text-xs text-slate-400">
                Pending users are displayed first.
              </p>
            </div>

            <span className="rounded-lg bg-slate-800 px-3 py-2 text-xs text-slate-300">
              {filteredUsers.length} users
            </span>
          </div>

          {loading ? (
            <div className="p-10 text-center text-slate-400">
              Loading users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-10 text-center text-slate-400">
              No users found.
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {filteredUsers.map((user) => (
                <div
                  key={user.user_id}
                  className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <p className="break-all font-semibold text-white">
                      {user.email}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Registered:{" "}
                      {new Date(user.created_at).toLocaleString()}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Email verified:{" "}
                      {user.email_verified_at
                        ? new Date(
                            user.email_verified_at
                          ).toLocaleString()
                        : "Not verified"}
                    </p>

                    <span
                      className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-bold uppercase ${statusStyle(
                        user.approval_status
                      )}`}
                    >
                      {user.approval_status}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {user.approval_status !== "approved" && (
                      <button
                        onClick={() =>
                          updateUser(user.user_id, "approved")
                        }
                        disabled={
                          actionId === user.user_id ||
                          !user.email_verified_at
                        }
                        title={
                          !user.email_verified_at
                            ? "Email must be verified first"
                            : "Approve user"
                        }
                        className="rounded-xl bg-green-600 px-4 py-2 text-sm font-bold text-white hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {actionId === user.user_id
                          ? "Please wait..."
                          : "Approve"}
                      </button>
                    )}

                    {user.approval_status !== "rejected" && (
                      <button
                        onClick={() =>
                          updateUser(user.user_id, "rejected")
                        }
                        disabled={actionId === user.user_id}
                        className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-40"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="mt-5 text-center text-xs text-slate-600">
          PageFlow Pro Secure Administration
        </p>
      </div>
    </main>
  );
}