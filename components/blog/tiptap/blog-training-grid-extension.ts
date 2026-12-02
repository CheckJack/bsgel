import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import {
  BLOG_TRAINING_GRID_ATTR,
  columnsForTrainingCount,
  formatTrainingIdsAttr,
  parseTrainingIdsAttr,
  type BlogTrainingGridAttrs,
} from "@/lib/blog-training-grid";
import { BlogTrainingGridNodeView } from "./blog-training-grid-node-view";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blogTrainingGrid: {
      insertBlogTrainingGrid: (attrs: BlogTrainingGridAttrs) => ReturnType;
      updateBlogTrainingGrid: (attrs: BlogTrainingGridAttrs) => ReturnType;
    };
  }
}

export const BlogTrainingGridExtension = Node.create({
  name: "blogTrainingGrid",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      trainingIds: {
        default: [],
        parseHTML: (element) =>
          parseTrainingIdsAttr(element.getAttribute("data-training-ids")),
        renderHTML: (attributes) => ({
          "data-training-ids": formatTrainingIdsAttr(attributes.trainingIds ?? []),
        }),
      },
      columns: {
        default: 2,
        parseHTML: (element) => {
          const value = parseInt(element.getAttribute("data-columns") || "2", 10);
          return Number.isFinite(value) ? value : 2;
        },
        renderHTML: (attributes) => ({
          "data-columns": String(attributes.columns ?? 2),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: `div[${BLOG_TRAINING_GRID_ATTR}]` }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        [BLOG_TRAINING_GRID_ATTR]: "",
        class: "blog-training-grid",
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(BlogTrainingGridNodeView);
  },

  addCommands() {
    return {
      insertBlogTrainingGrid:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: {
              trainingIds: attrs.trainingIds,
              columns:
                attrs.columns || columnsForTrainingCount(attrs.trainingIds.length || 2),
            },
          }),
      updateBlogTrainingGrid:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, {
            trainingIds: attrs.trainingIds,
            columns:
              attrs.columns || columnsForTrainingCount(attrs.trainingIds.length || 2),
          }),
    };
  },
});
