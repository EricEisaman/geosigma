import { handleDataWorkerRequest } from "./data-worker-core";

type DataWorkerScope = {
  onmessage:
    | ((event: MessageEvent<unknown>) => void)
    | null;
  postMessage(message: unknown): void;
};

const workerScope = self as unknown as DataWorkerScope;

workerScope.onmessage = (event) => {
  void handleDataWorkerRequest(event.data).then(
    (response) => {
      workerScope.postMessage(response);
    },
  );
};
