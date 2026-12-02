"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Eye, EyeOff, Check } from "lucide-react";

interface Permission {
  addProduct: "allow" | "deny";
  updateProduct: "allow" | "deny";
  deleteProduct: "allow" | "deny";
  applyDiscount: "allow" | "deny";
  createCoupon: "allow" | "deny";
}

export default function NewUserPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [permissions, setPermissions] = useState<Permission>({
    addProduct: "allow",
    updateProduct: "deny",
    deleteProduct: "allow",
    applyDiscount: "deny",
    createCoupon: "deny",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  if (!session || session.user.role !== "ADMIN") {
    return null;
  }

  const handlePermissionChange = (
    permission: keyof Permission,
    value: "allow" | "deny"
  ) => {
    setPermissions((prev) => ({
      ...prev,
      [permission]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validation
    if (!formData.name || !formData.email || !formData.password) {
      setError("Please fill in all required fields");
      return;
    }

    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: "ADMIN", // Set role to ADMIN for backend users
          permissions: permissions, // Send permissions
        }),
      });

      if (res.ok) {
        router.push("/admin/users");
      } else {
        const data = await res.json();
        setError(data.error || "Failed to create user");
      }
    } catch (error) {
      setError("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div className="border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          New user
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Create an admin or staff account
        </p>
      </div>
        <div className="text-sm text-brand-champagne dark:text-brand-champagne">
          Dashboard <span className="mx-2">&gt;</span> User{" "}
          <span className="mx-2">&gt;</span> Add New User
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Account Section */}
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-6 space-y-6">
            <div>
              <h2 className="text-lg font-semibold text-[#211f1c] dark:text-white mb-1">
                Account
              </h2>
              <p className="text-sm text-brand-champagne dark:text-brand-champagne">
                Fill in the information below to add a new account
              </p>
            </div>

            {/* Name Field */}
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                Name
              </label>
              <Input
                id="name"
                type="text"
                placeholder="Username"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="w-full"
                required
              />
            </div>

            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                Email
              </label>
              <Input
                id="email"
                type="email"
                placeholder="Email"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                className="w-full"
                required
              />
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                Password
              </label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  className="w-full pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-brand-champagne dark:text-white/40 hover:text-brand-champagne dark:hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm Password Field */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                Confirm password
              </label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm password"
                  value={formData.confirmPassword}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      confirmPassword: e.target.value,
                    })
                  }
                  className="w-full pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(!showConfirmPassword)
                  }
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-brand-champagne dark:text-white/40 hover:text-brand-champagne dark:hover:text-white"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Permission Section */}
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-6 space-y-6">
            <div>
              <h2 className="text-lg font-semibold text-[#211f1c] dark:text-white mb-1">
                Permission
              </h2>
              <p className="text-sm text-brand-champagne dark:text-brand-champagne">
                Items that the account is allowed to edit
              </p>
            </div>

            {/* Permission Toggles */}
            <div className="space-y-4">
              {/* Add Product */}
              <div>
                <label className="block text-sm font-medium text-[#211f1c] mb-2">
                  Add product
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handlePermissionChange("addProduct", "allow")}
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.addProduct === "allow"
 ? "bg-pink-900 text-white"
 : "border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white/80 border border-brand-champagne/25 dark:border-white/10 "
 }`}
                  >
                    {permissions.addProduct === "allow" && (
                      <Check className="h-4 w-4" />
                    )}
                    Allow
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePermissionChange("addProduct", "deny")}
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.addProduct === "deny"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.addProduct === "deny" && (
                      <Check className="h-4 w-4" />
                    )}
                    Deny
                  </button>
                </div>
              </div>

              {/* Update Product */}
              <div>
                <label className="block text-sm font-medium text-[#211f1c] mb-2">
                  Update product
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handlePermissionChange("updateProduct", "allow")
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.updateProduct === "allow"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.updateProduct === "allow" && (
                      <Check className="h-4 w-4" />
                    )}
                    Allow
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handlePermissionChange("updateProduct", "deny")
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.updateProduct === "deny"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.updateProduct === "deny" && (
                      <Check className="h-4 w-4" />
                    )}
                    Deny
                  </button>
                </div>
              </div>

              {/* Delete Product */}
              <div>
                <label className="block text-sm font-medium text-[#211f1c] mb-2">
                  Delete product
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handlePermissionChange("deleteProduct", "allow")
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.deleteProduct === "allow"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.deleteProduct === "allow" && (
                      <Check className="h-4 w-4" />
                    )}
                    Allow
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handlePermissionChange("deleteProduct", "deny")
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.deleteProduct === "deny"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.deleteProduct === "deny" && (
                      <Check className="h-4 w-4" />
                    )}
                    Deny
                  </button>
                </div>
              </div>

              {/* Apply Discount */}
              <div>
                <label className="block text-sm font-medium text-[#211f1c] mb-2">
                  Apply discount
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handlePermissionChange("applyDiscount", "allow")
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.applyDiscount === "allow"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.applyDiscount === "allow" && (
                      <Check className="h-4 w-4" />
                    )}
                    Allow
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handlePermissionChange("applyDiscount", "deny")
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.applyDiscount === "deny"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.applyDiscount === "deny" && (
                      <Check className="h-4 w-4" />
                    )}
                    Deny
                  </button>
                </div>
              </div>

              {/* Create Coupon */}
              <div>
                <label className="block text-sm font-medium text-[#211f1c] mb-2">
                  Create coupon
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handlePermissionChange("createCoupon", "allow")
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.createCoupon === "allow"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.createCoupon === "allow" && (
                      <Check className="h-4 w-4" />
                    )}
                    Allow
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handlePermissionChange("createCoupon", "deny")
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
 permissions.createCoupon === "deny"
 ? "bg-pink-900 text-white"
 : "bg-white text-[#211f1c] border border-brand-champagne/25 hover:bg-[#f7f5f2]"
 }`}
                  >
                    {permissions.createCoupon === "deny" && (
                      <Check className="h-4 w-4" />
                    )}
                    Deny
                  </button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-start">
          <Button
            type="submit"
            disabled={isLoading}
            className="bg-brand-black text-white hover:bg-pink-900 text-white font-medium px-8 py-2"
          >
            {isLoading ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </div>
  );
}

