"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Module = "roles" | "users" | "product" | "category" | "attributes" | "order" | "location";
type Action = "all" | "index" | "create" | "edit" | "delete";

interface Permissions {
  [module: string]: {
    [action: string]: boolean;
  };
}

const modules: { key: Module; label: string }[] = [
  { key: "roles", label: "Roles" },
  { key: "users", label: "Users" },
  { key: "product", label: "Product" },
  { key: "category", label: "Category" },
  { key: "attributes", label: "Attributes" },
  { key: "order", label: "Order" },
  { key: "location", label: "Location" },
];

const actions: { key: Action; label: string }[] = [
  { key: "all", label: "All" },
  { key: "index", label: "Index" },
  { key: "create", label: "Create" },
  { key: "edit", label: "Edit" },
  { key: "delete", label: "Delete" },
];

export default function NewRolePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [permissions, setPermissions] = useState<Permissions>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handlePermissionChange = (module: Module, action: Action, checked: boolean) => {
    setPermissions((prev) => {
      const newPermissions = { ...prev };
      if (!newPermissions[module]) {
        newPermissions[module] = {};
      }
      newPermissions[module][action] = checked;

      // If "all" is checked, check all other actions
      if (action === "all" && checked) {
        actions.forEach((a) => {
          if (a.key !== "all") {
            newPermissions[module][a.key] = true;
          }
        });
      }
      // If "all" is unchecked, uncheck all other actions
      else if (action === "all" && !checked) {
        actions.forEach((a) => {
          if (a.key !== "all") {
            newPermissions[module][a.key] = false;
          }
        });
      }
      // If any other action is unchecked, uncheck "all"
      else if (action !== "all" && !checked) {
        newPermissions[module]["all"] = false;
      }
      // If all other actions are checked, check "all"
      else if (action !== "all" && checked) {
        const allOtherActionsChecked = actions
          .filter((a) => a.key !== "all")
          .every((a) => newPermissions[module][a.key] === true || (a.key === action && checked));
        if (allOtherActionsChecked) {
          newPermissions[module]["all"] = true;
        }
      }

      return newPermissions;
    });
  };

  const isPermissionChecked = (module: Module, action: Action): boolean => {
    return permissions[module]?.[action] === true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Role name is required");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          permissions: permissions,
        }),
      });

      if (res.ok) {
        router.push("/admin/roles");
      } else {
        const data = await res.json();
        setError(data.error || "Failed to create role");
        setIsLoading(false);
      }
    } catch (error) {
      console.error("Failed to create role:", error);
      setError("Failed to create role. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div>
      {/* Header with Title and Breadcrumb */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div className="border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          New role
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Create a permission role
        </p>
      </div>
        <div className="text-sm text-brand-champagne dark:text-brand-champagne">
          Dashboard <span className="mx-2">&gt;</span> Roles{" "}
          <span className="mx-2">&gt;</span> Create role
        </div>
      </div>

      {/* Form Card */}
      <Card className="bg-[#f7f5f2] dark:bg-[#211f1c]">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
              <div className="p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
                {error}
              </div>
            )}

            {/* Name Section */}
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-bold text-[#211f1c] dark:text-white mb-2"
              >
                Name
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Username"
                className="w-full px-4 py-2 border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne dark:placeholder:text-brand-champagne"
              />
            </div>

            {/* Permissions Section */}
            <div>
              <label className="block text-sm font-bold text-[#211f1c] dark:text-white mb-4">
                Permissions
              </label>
              
              {/* Permissions Grid */}
              <div className="bg-white dark:bg-white/[0.03] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-brand-champagne/15 dark:border-white/10">
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                          Module
                        </th>
                        {actions.map((action) => (
                          <th
                            key={action.key}
                            className="px-6 py-3 text-center text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80"
                          >
                            {action.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-white/[0.03]">
                      {modules.map((module, index) => (
                        <tr 
                          key={module.key} 
                          className={index < modules.length - 1 ? "border-b border-brand-champagne/15 dark:border-white/10" : ""}
                        >
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-[#211f1c] dark:text-white">
                            {module.label}
                          </td>
                          {actions.map((action) => (
                            <td key={action.key} className="px-6 py-4 whitespace-nowrap text-center">
                              <input
                                type="checkbox"
                                checked={isPermissionChecked(module.key, action.key)}
                                onChange={(e) =>
                                  handlePermissionChange(
                                    module.key,
                                    action.key,
                                    e.target.checked
                                  )
                                }
                                className="w-4 h-4 text-pink-900 dark:text-brand-sweet-bianca border-brand-champagne/25 dark:border-white/10 rounded focus:ring-brand-sweet-bianca/80 cursor-pointer bg-white dark:bg-[#211f1c]"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Save button */}
            <div className="flex justify-center pt-4">
              <Button
                type="submit"
                disabled={isLoading}
                className="bg-brand-black text-white hover:bg-pink-900 text-white px-8 py-2 rounded-lg font-medium"
              >
                {isLoading ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

