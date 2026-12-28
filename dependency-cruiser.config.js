export default {
  forbidden: [
    {
      name: "model-independent",
      severity: "error",
      from: { path: "^src/model/" },
      to: { path: "^src/(view|controller)/" },
    },
    {
      name: "view-passive",
      severity: "error",
      from: { path: "^src/view/" },
      to: { path: "^src/(model|controller)/" },
    },
    {
      name: "controller-off-view",
      severity: "error",
      from: { path: "^src/controller/" },
      to: { path: "^src/view/" },
    },
    {
      name: "no-three",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "node_modules/three/" },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
  },
};
