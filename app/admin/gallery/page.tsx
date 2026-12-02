"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { 
  Upload, 
  Download, 
  FolderPlus, 
  Filter, 
  Eye,
  Grid3x3,
  List,
  ChevronDown,
  Search,
  Folder,
  File,
  X,
  Trash2,
  ArrowLeft,
  Image as ImageIcon,
  Edit2,
  Check,
  MoreVertical,
  Move,
  Copy,
  ZoomIn,
  Calendar,
  FileText,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Square
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import Image from "next/image";
import { useLanguage } from "@/contexts/language-context";

interface GalleryItem {
  id: string;
  name: string;
  type: "FILE" | "FOLDER";
  url?: string | null;
  mimeType?: string | null;
  size?: number | null;
  folderId?: string | null;
  description?: string | null;
  coverPictureUrl?: string | null;
  optimizeWidth?: number | null;
  optimizeHeight?: number | null;
  createdAt: string;
  updatedAt: string;
  items?: GalleryItem[];
}

interface UploadProgress {
  file: File;
  progress: number;
  status: "uploading" | "success" | "error";
  error?: string;
}

export default function GalleryPage() {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState("name");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderStack, setFolderStack] = useState<GalleryItem[]>([]);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderDescription, setNewFolderDescription] = useState("");
  const [coverPicture, setCoverPicture] = useState<File | null>(null);
  const [optimizeWidth, setOptimizeWidth] = useState<string>("");
  const [optimizeHeight, setOptimizeHeight] = useState<string>("");
  const coverPictureInputRef = useRef<HTMLInputElement>(null);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [showPreview, setShowPreview] = useState<GalleryItem | null>(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch gallery items
  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (currentFolderId) params.append("folderId", currentFolderId);
      if (debouncedSearchQuery) params.append("search", debouncedSearchQuery);
      if (filterType !== "all") params.append("type", filterType);
      params.append("sortBy", sortBy);

      const response = await fetch(`/api/gallery?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setGalleryItems(data);
      } else {
        toast(t("admin.gallery.fetchFailed"), "error");
      }
    } catch (error) {
      console.error("Error fetching gallery items:", error);
      toast(t("admin.gallery.fetchFailed"), "error");
    } finally {
      setLoading(false);
    }
  }, [currentFolderId, debouncedSearchQuery, filterType, sortBy]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // Reset selection when folder changes
  useEffect(() => {
    setSelectedItems(new Set());
  }, [currentFolderId]);

  // Handle upload
  const handleUpload = async () => {
    if (uploadFiles.length === 0) return;

    try {
      setUploading(true);
      const newProgress: UploadProgress[] = uploadFiles.map(file => ({
        file,
        progress: 0,
        status: "uploading"
      }));
      setUploadProgress(newProgress);

      // Upload files sequentially with progress
      for (let i = 0; i < uploadFiles.length; i++) {
        const file = uploadFiles[i];
        const formData = new FormData();
        formData.append("action", "upload");
        formData.append("file", file);
        if (currentFolderId) formData.append("folderId", currentFolderId);
        if (uploadDescription) formData.append("description", uploadDescription);

        try {
          const response = await fetch("/api/gallery", {
            method: "POST",
            body: formData,
          });

          if (response.ok) {
            setUploadProgress(prev => {
              const updated = [...prev];
              updated[i] = { ...updated[i], progress: 100, status: "success" };
              return updated;
            });
          } else {
            const error = await response.json();
            setUploadProgress(prev => {
              const updated = [...prev];
              updated[i] = {
                ...updated[i],
                progress: 0,
                status: "error",
                error: error.error || "Upload failed"
              };
              return updated;
            });
            toast(t("admin.gallery.uploadFailedDetail", { name: file.name, detail: error.error || t("toasts.uploadFailed") }), "error");
          }
        } catch (error) {
          setUploadProgress(prev => {
            const updated = [...prev];
            updated[i] = {
              ...updated[i],
              progress: 0,
              status: "error",
              error: "Network error"
            };
            return updated;
          });
          toast(t("admin.gallery.uploadFailedNamed", { name: file.name }), "error");
        }
      }

      // Wait a bit then refresh and close
      setTimeout(() => {
        setShowUploadModal(false);
        setUploadFiles([]);
        setUploadDescription("");
        setUploadProgress([]);
        fetchItems();
        toast(t("admin.gallery.uploadCompleted"), "success");
      }, 1000);
    } catch (error) {
      console.error("Error uploading files:", error);
      toast(t("admin.gallery.uploadFailed"), "error");
    } finally {
      setUploading(false);
    }
  };

  // Handle create folder
  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) {
      toast(t("admin.gallery.folderNameRequired"), "error");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("action", "createFolder");
      formData.append("name", newFolderName);
      if (currentFolderId) formData.append("folderId", currentFolderId);
      if (newFolderDescription) formData.append("description", newFolderDescription);
      
      // Add cover picture if selected
      if (coverPicture) {
        formData.append("coverPicture", coverPicture);
      }
      
      // Add optimize dimensions if provided
      if (optimizeWidth) {
        formData.append("optimizeWidth", optimizeWidth);
      }
      if (optimizeHeight) {
        formData.append("optimizeHeight", optimizeHeight);
      }

      const response = await fetch("/api/gallery", {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        setShowFolderModal(false);
        setNewFolderName("");
        setNewFolderDescription("");
        setCoverPicture(null);
        setOptimizeWidth("");
        setOptimizeHeight("");
        if (coverPictureInputRef.current) {
          coverPictureInputRef.current.value = "";
        }
        toast(t("admin.gallery.folderCreated"), "success");
        fetchItems();
      } else {
        const error = await response.json();
        toast(error.error || t("admin.gallery.folderCreateFailed"), "error");
      }
    } catch (error) {
      console.error("Error creating folder:", error);
      toast(t("admin.gallery.folderCreateFailed"), "error");
    }
  };

  // Handle download
  const handleDownload = async (item: GalleryItem) => {
    if (item.type === "FOLDER") {
      toast(t("admin.gallery.cannotDownloadFolders"), "warning");
      return;
    }

    if (item.url) {
      const link = document.createElement("a");
      link.href = item.url;
      link.download = item.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast(t("admin.gallery.downloadStarted"), "success");
    }
  };

  // Handle bulk download
  const handleBulkDownload = async () => {
    const files = galleryItems.filter(item => 
      item.type === "FILE" && selectedItems.has(item.id)
    );
    
    if (files.length === 0) {
      toast(t("admin.gallery.noFilesSelected"), "warning");
      return;
    }

    files.forEach(item => {
      if (item.url) {
        const link = document.createElement("a");
        link.href = item.url;
        link.download = item.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    });
    
    toast(t("admin.gallery.downloadedCount", { count: String(files.length) }), "success");
  };

  // Handle delete
  const handleDelete = async (item: GalleryItem) => {
    if (!confirm(`Are you sure you want to delete "${item.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/gallery?id=${item.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast(t("admin.gallery.deleteSuccess"), "success");
        fetchItems();
      } else {
        const error = await response.json();
        toast(error.error || t("admin.gallery.deleteFailed"), "error");
      }
    } catch (error) {
      console.error("Error deleting item:", error);
      toast(t("admin.gallery.deleteFailed"), "error");
    }
  };

  // Handle bulk delete
  const handleBulkDelete = async () => {
    const itemsToDelete = galleryItems.filter(item => selectedItems.has(item.id));
    
    if (itemsToDelete.length === 0) {
      toast(t("admin.gallery.noItemsSelected"), "warning");
      return;
    }

    if (!confirm(`Are you sure you want to delete ${itemsToDelete.length} item(s)?`)) {
      return;
    }

    try {
      const deletePromises = itemsToDelete.map(item =>
        fetch(`/api/gallery?id=${item.id}`, { method: "DELETE" })
      );

      const results = await Promise.allSettled(deletePromises);
      const successCount = results.filter(r => r.status === "fulfilled").length;
      const failCount = results.length - successCount;

      if (failCount === 0) {
        toast(t("admin.gallery.deletedCountSuccess", { count: String(successCount) }), "success");
      } else {
        toast(t("admin.gallery.deletedCountPartial", { count: String(successCount), failCount: String(failCount) }), "warning");
      }

      setSelectedItems(new Set());
      fetchItems();
    } catch (error) {
      console.error("Error deleting items:", error);
      toast(t("admin.gallery.deleteFailed"), "error");
    }
  };

  // Handle edit/rename
  const handleEdit = (item: GalleryItem) => {
    setEditingItem(item.id);
    setEditName(item.name);
    setEditDescription(item.description || "");
  };

  const handleSaveEdit = async (itemId: string) => {
    try {
      const response = await fetch(`/api/gallery/${itemId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          description: editDescription,
        }),
      });

      if (response.ok) {
        toast(t("admin.gallery.updateSuccess"), "success");
        setEditingItem(null);
        setEditName("");
        setEditDescription("");
        fetchItems();
      } else {
        const error = await response.json();
        toast(error.error || t("admin.gallery.updateFailed"), "error");
      }
    } catch (error) {
      console.error("Error updating item:", error);
      toast(t("admin.gallery.updateFailed"), "error");
    }
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    setEditName("");
    setEditDescription("");
  };

  // Handle folder navigation
  const handleFolderClick = (folder: GalleryItem) => {
    setFolderStack([...folderStack, folder]);
    setCurrentFolderId(folder.id);
  };

  const handleBack = () => {
    if (folderStack.length > 0) {
      const newStack = [...folderStack];
      newStack.pop();
      setFolderStack(newStack);
      setCurrentFolderId(newStack.length > 0 ? newStack[newStack.length - 1].id : null);
    } else {
      setCurrentFolderId(null);
    }
  };

  // Handle selection
  const toggleSelection = (itemId: string) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const toggleSelectAll = () => {
    if (selectedItems.size === galleryItems.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(galleryItems.map(item => item.id)));
    }
  };

  // Handle drag and drop
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setDragOver(true);
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setDragOver(false);
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    setIsDragging(false);
    dragCounter.current = 0;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      // Filter to only allow files, not folders
      const validFiles = files.filter(file => file.type || file.size > 0);
      if (validFiles.length > 0) {
        setUploadFiles(validFiles);
        setShowUploadModal(true);
      } else {
        toast(t("admin.gallery.selectFiles"), "warning");
      }
    }
  };

  // Handle file input change
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      setUploadFiles(files);
    }
  };

  // Handle image preview
  const openPreview = (item: GalleryItem) => {
    if (item.type === "FILE" && isImage(item.mimeType) && item.url) {
      const images = galleryItems.filter(i => 
        i.type === "FILE" && isImage(i.mimeType) && i.url
      );
      const index = images.findIndex(i => i.id === item.id);
      setPreviewIndex(index >= 0 ? index : 0);
      setShowPreview(item);
    }
  };

  const navigatePreview = (direction: "prev" | "next") => {
    const images = galleryItems.filter(i => 
      i.type === "FILE" && isImage(i.mimeType) && i.url
    );
    
    if (direction === "prev") {
      const newIndex = previewIndex > 0 ? previewIndex - 1 : images.length - 1;
      setPreviewIndex(newIndex);
      setShowPreview(images[newIndex]);
    } else {
      const newIndex = previewIndex < images.length - 1 ? previewIndex + 1 : 0;
      setPreviewIndex(newIndex);
      setShowPreview(images[newIndex]);
    }
  };

  // Format file size
  const formatFileSize = (bytes: number | null | undefined) => {
    if (!bytes) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  // Check if item is image
  const isImage = (mimeType: string | null | undefined) => {
    return mimeType?.startsWith("image/") || false;
  };

  // Get image items for preview navigation
  const imageItems = galleryItems.filter(i => 
    i.type === "FILE" && isImage(i.mimeType) && i.url
  );

  const filteredItems = galleryItems;

  return (
    <div 
      className="space-y-6"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag and Drop Overlay */}
      {isDragging && (
        <div className="fixed inset-0 bg-pink-900/20 backdrop-blur-sm z-[60] flex items-center justify-center border-4 border-dashed border-pink-900">
          <div className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] p-8 rounded-lg shadow-xl text-center">
            <Upload className="h-16 w-16 text-pink-900 dark:text-brand-sweet-bianca mx-auto mb-4" />
            <p className="text-xl font-semibold text-[#211f1c] dark:text-white">
              Drop files here to upload
            </p>
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          {currentFolderId && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              className="flex-shrink-0"
              aria-label={t("admin.gallery.goBack")}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <div>
            <div className="border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          Gallery
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Site gallery images and albums
        </p>
      </div>
            {folderStack.length > 0 && (
              <div className="text-sm text-brand-champagne dark:text-brand-champagne mt-1">
                {folderStack.map((f, i) => (
                  <span key={f.id}>
                    {i > 0 && " / "}
                    {f.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4 w-full md:w-auto flex-wrap">
          <div className="text-sm text-brand-champagne dark:text-brand-champagne order-2 md:order-1">
            Dashboard <span className="mx-2">&gt;</span> Gallery
          </div>
          <div className="flex-1 md:flex-initial order-1 md:order-2 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
              <input
                type="text"
                placeholder={t("admin.gallery.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-brand-champagne/15 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne dark:placeholder:text-brand-champagne"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button 
              className="bg-brand-black text-white hover:bg-pink-900 text-white flex items-center gap-2"
              onClick={() => setShowUploadModal(true)}
            >
              <Upload className="h-4 w-4" />
              Upload
            </Button>
            {selectedItems.size > 0 && (
              <>
                <Button 
                  variant="outline" 
                  className="flex items-center gap-2"
                  onClick={handleBulkDownload}
                >
                  <Download className="h-4 w-4" />
                  Download ({selectedItems.size})
                </Button>
                <Button 
                  variant="outline" 
                  className="flex items-center gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                  onClick={handleBulkDelete}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete ({selectedItems.size})
                </Button>
              </>
            )}
            <Button 
              variant="outline" 
              className="flex items-center gap-2"
              onClick={() => setShowFolderModal(true)}
            >
              <FolderPlus className="h-4 w-4" />
              Create folder
            </Button>
            <div className="flex items-center gap-2 border-l border-brand-champagne/15 dark:border-white/10 pl-3 ml-3">
              <label className="text-sm text-brand-champagne dark:text-brand-champagne">Filter:</label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="pl-2 pr-8 py-1.5 rounded-lg border border-brand-champagne/15 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent cursor-pointer"
              >
                <option value="all">All</option>
                <option value="FILE">Files Only</option>
                <option value="FOLDER">Folders Only</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Gallery Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={toggleSelectAll}
            className="p-2 rounded transition-colors"
            aria-label={selectedItems.size === galleryItems.length ? "Deselect all" : "Select all"}
          >
            {selectedItems.size === galleryItems.length ? (
              <CheckSquare className="h-5 w-5 text-pink-900 dark:text-brand-sweet-bianca" />
            ) : (
              <Square className="h-5 w-5 text-brand-champagne" />
            )}
          </button>
          <div className="text-sm font-medium text-[#211f1c] dark:text-white/80">
            {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"}
            {selectedItems.size > 0 && ` • ${selectedItems.size} selected`}
          </div>
        </div>
        <div className="flex items-center gap-4">
          {/* Sort Dropdown */}
          <div className="flex items-center gap-2">
            <label className="text-sm text-brand-champagne dark:text-brand-champagne">Sort</label>
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 rounded-lg border border-brand-champagne/15 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent cursor-pointer"
              >
                <option value="name">Name</option>
                <option value="date">Date Created</option>
                <option value="size">Size</option>
                <option value="type">Type</option>
              </select>
              <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40 pointer-events-none" />
            </div>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 border border-brand-champagne/15 dark:border-white/10 rounded-lg p-1 bg-white dark:bg-[#211f1c]">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-2 rounded transition-colors ${
 viewMode === "grid"
 ? "bg-pink-900 text-white"
 : "text-brand-champagne dark:text-brand-champagne "
 }`}
              aria-label="Grid view"
            >
              <Grid3x3 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-2 rounded transition-colors ${
 viewMode === "list"
 ? "bg-pink-900 text-white"
 : "text-brand-champagne dark:text-brand-champagne "
 }`}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Gallery Grid/List */}
      {loading ? (
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-12 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-900 mx-auto"></div>
            <p className="text-brand-champagne dark:text-brand-champagne mt-4">Loading...</p>
          </CardContent>
        </Card>
      ) : filteredItems.length === 0 ? (
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-12 text-center">
            <Folder className="h-16 w-16 text-brand-champagne mx-auto mb-4" />
            <p className="text-brand-champagne dark:text-brand-champagne mb-4">No items found</p>
            <Button 
              onClick={() => setShowUploadModal(true)}
              className="bg-brand-black text-white hover:bg-pink-900 text-white"
            >
              <Upload className="h-4 w-4 mr-2" />
              Upload Files
            </Button>
          </CardContent>
        </Card>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filteredItems.map((item) => (
            <Card 
              key={item.id} 
              className={`border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden hover:shadow-lg transition-shadow group relative ${
 selectedItems.has(item.id) ? "ring-2 ring-pink-900" : ""
 }`}
            >
              <CardContent className="p-0">
                <div className="relative w-full aspect-square bg-[#f7f5f2] dark:bg-white/10">
                  {/* Selection Checkbox */}
                  <div className="absolute top-2 left-2 z-10">
                    <button
                      onClick={() => toggleSelection(item.id)}
                      className="p-1 bg-white/90 dark:bg-[#211f1c]/90 rounded hover:bg-white dark:hover:bg-white/10 transition-colors"
                      aria-label={selectedItems.has(item.id) ? "Deselect" : "Select"}
                    >
                      {selectedItems.has(item.id) ? (
                        <CheckSquare className="h-5 w-5 text-pink-900 dark:text-brand-sweet-bianca" />
                      ) : (
                        <Square className="h-5 w-5 text-brand-champagne" />
                      )}
                    </button>
                  </div>

                  {item.type === "FOLDER" ? (
                    item.coverPictureUrl ? (
                      <Image
                        src={item.coverPictureUrl}
                        alt={item.name}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <Folder className="h-16 w-16 text-pink-900 dark:text-brand-sweet-bianca" />
                      </div>
                    )
                  ) : isImage(item.mimeType) && item.url ? (
                    <Image
                      src={item.url}
                      alt={item.name}
                      fill
                      className="object-cover cursor-pointer"
                      onClick={() => openPreview(item)}
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <File className="h-16 w-16 text-brand-champagne" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-opacity flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                    {item.type === "FILE" && isImage(item.mimeType) && item.url && (
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => openPreview(item)}
                        className="bg-white hover:bg-[#f7f5f2]"
                        aria-label="Preview image"
                      >
                        <ZoomIn className="h-4 w-4" />
                      </Button>
                    )}
                    {item.type === "FILE" && (
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => handleDownload(item)}
                        className="bg-white hover:bg-[#f7f5f2]"
                        aria-label="Download"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="secondary"
                      onClick={() => handleEdit(item)}
                      className="bg-white hover:bg-[#f7f5f2]"
                      aria-label="Edit"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="destructive"
                      onClick={() => handleDelete(item)}
                      className="bg-red-500 hover:bg-red-600"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="p-4">
                  {editingItem === item.id ? (
                    <div className="space-y-2">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="text-sm"
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleSaveEdit(item.id)}
                          className="bg-brand-black text-white hover:bg-pink-900"
                        >
                          <Check className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleCancelEdit}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <p 
                          className="text-sm text-[#211f1c] dark:text-white/80 line-clamp-2 flex-1 cursor-pointer hover:text-pink-900 dark:text-brand-sweet-bianca"
                          onClick={() => item.type === "FOLDER" ? handleFolderClick(item) : openPreview(item)}
                          title={item.name}
                        >
                          {item.name}
                        </p>
                        {item.type === "FOLDER" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleFolderClick(item)}
                            className="flex-shrink-0"
                            aria-label="Open folder"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      {item.type === "FILE" && item.size && (
                        <p className="text-xs text-brand-champagne dark:text-brand-champagne mt-1">
                          {formatFileSize(item.size)}
                        </p>
                      )}
                      {item.description && (
                        <p className="text-xs text-brand-champagne dark:text-brand-champagne mt-1 line-clamp-1">
                          {item.description}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-0">
            <div className="divide-y divide-brand-champagne/10 dark:divide-white/10">
              {filteredItems.map((item) => (
                <div 
                  key={item.id} 
                  className={`p-4 flex items-center gap-4 transition-colors group ${
 selectedItems.has(item.id) ? "bg-brand-sweet-bianca/40 dark:bg-brand-sweet-bianca/10" : ""
 }`}
                >
                  <button
                    onClick={() => toggleSelection(item.id)}
                    className="flex-shrink-0"
                    aria-label={selectedItems.has(item.id) ? "Deselect" : "Select"}
                  >
                    {selectedItems.has(item.id) ? (
                      <CheckSquare className="h-5 w-5 text-pink-900 dark:text-brand-sweet-bianca" />
                    ) : (
                      <Square className="h-5 w-5 text-brand-champagne" />
                    )}
                  </button>
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-[#f7f5f2] dark:bg-white/10 flex-shrink-0">
                    {item.type === "FOLDER" ? (
                      item.coverPictureUrl ? (
                        <Image
                          src={item.coverPictureUrl}
                          alt={item.name}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full">
                          <Folder className="h-10 w-10 text-pink-900 dark:text-brand-sweet-bianca" />
                        </div>
                      )
                    ) : isImage(item.mimeType) && item.url ? (
                      <Image
                        src={item.url}
                        alt={item.name}
                        fill
                        className="object-cover cursor-pointer"
                        onClick={() => openPreview(item)}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <File className="h-10 w-10 text-brand-champagne" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    {editingItem === item.id ? (
                      <div className="space-y-2">
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="text-sm mb-2"
                          autoFocus
                        />
                        <Input
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Description (optional)"
                          className="text-sm"
                        />
                        <div className="flex gap-2 mt-2">
                          <Button
                            size="sm"
                            onClick={() => handleSaveEdit(item.id)}
                            className="bg-brand-black text-white hover:bg-pink-900"
                          >
                            <Check className="h-3 w-3 mr-1" />
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleCancelEdit}
                          >
                            <X className="h-3 w-3 mr-1" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p 
                          className="text-sm font-medium text-[#211f1c] dark:text-white/80 truncate cursor-pointer hover:text-pink-900 dark:text-brand-sweet-bianca"
                          onClick={() => item.type === "FOLDER" ? handleFolderClick(item) : openPreview(item)}
                          title={item.name}
                        >
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="text-xs text-brand-champagne dark:text-brand-champagne truncate mt-1">
                            {item.description}
                          </p>
                        )}
                        {item.type === "FILE" && (
                          <div className="flex items-center gap-4 mt-1 text-xs text-brand-champagne dark:text-brand-champagne">
                            {item.size && <span>{formatFileSize(item.size)}</span>}
                            {item.mimeType && <span>{item.mimeType}</span>}
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {formatDate(item.createdAt)}
                            </span>
                          </div>
                        )}
                        {item.type === "FOLDER" && item.items && (
                          <p className="text-xs text-brand-champagne dark:text-brand-champagne mt-1">
                            {item.items.length} item{item.items.length !== 1 ? "s" : ""}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    {item.type === "FOLDER" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleFolderClick(item)}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Open
                      </Button>
                    ) : (
                      <>
                        {isImage(item.mimeType) && item.url && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openPreview(item)}
                          >
                            <ZoomIn className="h-4 w-4 mr-2" />
                            Preview
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownload(item)}
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Download
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(item)}
                    >
                      <Edit2 className="h-4 w-4 mr-2" />
                      Edit
                    </Button>
                    <Button
                      size="icon"
                      variant="destructive"
                      onClick={() => handleDelete(item)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-[#211f1c] dark:text-white">Upload Files</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setShowUploadModal(false);
                    setUploadFiles([]);
                    setUploadDescription("");
                    setUploadProgress([]);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    Files
                  </label>
                  <div
                    className="relative border-2 border-dashed border-brand-champagne/25 dark:border-white/10 rounded-lg p-6 flex flex-col items-center justify-center cursor-pointer hover:border-pink-900 dark:hover:border-brand-sweet-bianca transition-colors bg-[#f7f5f2] dark:bg-white/[0.04]/50"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <Upload className="h-8 w-8 text-brand-champagne mb-2" />
                    <p className="text-sm text-brand-champagne dark:text-brand-champagne text-center">
                      Click to browse or drag and drop files here
                    </p>
                  </div>
                  {uploadFiles.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {uploadFiles.map((file, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-[#f7f5f2] dark:bg-white/[0.04] rounded">
                          <span className="text-sm text-[#211f1c] dark:text-white/80 truncate flex-1">
                            {file.name} ({(file.size / 1024).toFixed(2)} KB)
                          </span>
                          {uploadProgress[index] && (
                            <div className="ml-4 flex items-center gap-2">
                              {uploadProgress[index].status === "uploading" && (
                                <div className="w-24 h-2 bg-[#f4f0eb] dark:bg-brand-champagne rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-pink-900 transition-all"
                                    style={{ width: `${uploadProgress[index].progress}%` }}
                                  />
                                </div>
                              )}
                              {uploadProgress[index].status === "success" && (
                                <Check className="h-4 w-4 text-green-600" />
                              )}
                              {uploadProgress[index].status === "error" && (
                                <X className="h-4 w-4 text-red-600" />
                              )}
                            </div>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              setUploadFiles(prev => prev.filter((_, i) => i !== index));
                              setUploadProgress(prev => prev.filter((_, i) => i !== index));
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    Description (optional)
                  </label>
                  <Input
                    type="text"
                    value={uploadDescription}
                    onChange={(e) => setUploadDescription(e.target.value)}
                    placeholder="Enter description for all files..."
                  />
                </div>
                <div className="flex gap-3 justify-end">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowUploadModal(false);
                      setUploadFiles([]);
                      setUploadDescription("");
                      setUploadProgress([]);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleUpload}
                    disabled={uploadFiles.length === 0 || uploading}
                    className="bg-brand-black text-white hover:bg-pink-900"
                  >
                    {uploading ? "Uploading..." : `Upload ${uploadFiles.length} file(s)`}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Folder Modal */}
      {showFolderModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-[#211f1c] dark:text-white">Create Folder</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setShowFolderModal(false);
                    setNewFolderName("");
                    setNewFolderDescription("");
                    setCoverPicture(null);
                    setOptimizeWidth("");
                    setOptimizeHeight("");
                    if (coverPictureInputRef.current) {
                      coverPictureInputRef.current.value = "";
                    }
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    Folder Name *
                  </label>
                  <Input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Enter folder name..."
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleCreateFolder();
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    Description (optional)
                  </label>
                  <Input
                    type="text"
                    value={newFolderDescription}
                    onChange={(e) => setNewFolderDescription(e.target.value)}
                    placeholder="Enter description..."
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleCreateFolder();
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    Cover Picture (optional)
                  </label>
                  <div
                    className="relative border-2 border-dashed border-brand-champagne/25 dark:border-white/10 rounded-lg p-4 flex flex-col items-center justify-center cursor-pointer hover:border-pink-900 dark:hover:border-brand-sweet-bianca transition-colors bg-[#f7f5f2] dark:bg-white/[0.04]/50"
                    onClick={() => coverPictureInputRef.current?.click()}
                  >
                    <input
                      ref={coverPictureInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setCoverPicture(file);
                        }
                      }}
                      className="hidden"
                    />
                    {coverPicture ? (
                      <div className="w-full space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-[#211f1c] dark:text-white/80 truncate flex-1">
                            {coverPicture.name}
                          </span>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCoverPicture(null);
                              if (coverPictureInputRef.current) {
                                coverPictureInputRef.current.value = "";
                              }
                            }}
                            className="flex-shrink-0"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="w-full h-32 relative rounded overflow-hidden bg-[#f7f5f2] dark:bg-[#211f1c]">
                          <Image
                            src={URL.createObjectURL(coverPicture)}
                            alt="Preview"
                            fill
                            className="object-cover"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <ImageIcon className="h-8 w-8 text-brand-champagne mb-2" />
                        <p className="text-sm text-brand-champagne dark:text-brand-champagne text-center">
                          Click to select a cover picture
                        </p>
                        <p className="text-xs text-brand-champagne dark:text-white/40 mt-1">
                          Recommended: JPG, PNG, or WebP
                        </p>
                      </>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    Optimize Size (optional)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-brand-champagne dark:text-brand-champagne mb-1">
                        Width (px)
                      </label>
                      <Input
                        type="number"
                        value={optimizeWidth}
                        onChange={(e) => setOptimizeWidth(e.target.value)}
                        placeholder="Width"
                        min="1"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-brand-champagne dark:text-brand-champagne mb-1">
                        Height (px)
                      </label>
                      <Input
                        type="number"
                        value={optimizeHeight}
                        onChange={(e) => setOptimizeHeight(e.target.value)}
                        placeholder="Height"
                        min="1"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-brand-champagne dark:text-white/40 mt-1">
                    Specify dimensions for optimized cover picture display
                  </p>
                </div>
                <div className="flex gap-3 justify-end">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowFolderModal(false);
                      setNewFolderName("");
                      setNewFolderDescription("");
                      setCoverPicture(null);
                      setOptimizeWidth("");
                      setOptimizeHeight("");
                      if (coverPictureInputRef.current) {
                        coverPictureInputRef.current.value = "";
                      }
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleCreateFolder}
                    className="bg-brand-black text-white hover:bg-pink-900"
                  >
                    Create
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Image Preview Modal */}
      {showPreview && showPreview.url && (
        <div 
          className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center"
          onClick={() => setShowPreview(null)}
        >
          <button
            onClick={() => setShowPreview(null)}
            className="absolute top-4 right-4 text-white hover:bg-white/20 p-2 rounded transition-colors"
            aria-label="Close preview"
          >
            <X className="h-6 w-6" />
          </button>
          
          {imageItems.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigatePreview("prev");
                }}
                className="absolute left-4 text-white hover:bg-white/20 p-2 rounded transition-colors"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigatePreview("next");
                }}
                className="absolute right-4 text-white hover:bg-white/20 p-2 rounded transition-colors"
                aria-label="Next image"
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}

          <div className="max-w-7xl max-h-[90vh] p-4" onClick={(e) => e.stopPropagation()}>
            <div className="relative w-full h-full flex items-center justify-center">
              <Image
                src={showPreview.url}
                alt={showPreview.name}
                width={1200}
                height={1200}
                className="max-w-full max-h-[90vh] object-contain"
                unoptimized
              />
            </div>
            <div className="mt-4 text-center text-white">
              <p className="text-lg font-semibold">{showPreview.name}</p>
              {showPreview.description && (
                <p className="text-sm text-white/80 mt-1">{showPreview.description}</p>
              )}
              {imageItems.length > 1 && (
                <p className="text-sm text-brand-champagne mt-2">
                  {previewIndex + 1} of {imageItems.length}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}