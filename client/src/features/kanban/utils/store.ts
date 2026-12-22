import { create } from 'zustand';
import { v4 as uuid } from 'uuid';

export type Priority = 'low' | 'medium' | 'high';

export type Task = {
  id: string;
  title: string;
  priority: Priority;
  description?: string;
  assignee?: string;
  dueDate?: string;
};

type KanbanState = {
  columns: Record<string, Task[]>;
  setColumns: (columns: Record<string, Task[]>) => void;
  addTask: (title: string, description?: string) => void;
};

export const useTaskStore = create<KanbanState>()((set) => ({
  columns: { backlog: [], inProgress: [], done: [] },

  setColumns: (columns) => set({ columns }),

  addTask: (title, description) =>
    set((state) => ({
      columns: {
        ...state.columns,
        backlog: [
          {
            id: uuid(),
            title,
            description,
            priority: 'medium' as Priority,
            assignee: undefined,
            dueDate: undefined
          },
          ...(state.columns.backlog ?? [])
        ]
      }
    }))
}));
