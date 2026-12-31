import type { Environment, Files, Import, Result, ServerLabels, VisitorStorage, Transfer as TransferPort } from '../ports';

/** Everything the browser keeps for the visitor, to a file and back (US-F2…US-F5). */
export class Transfer implements TransferPort {
    constructor(
        private readonly storage: VisitorStorage,
        private readonly files: Files,
        private readonly environment: Environment,
        private readonly labels: ServerLabels,
    ) {}

    export(): void {
        throw new Error('todo');
    }

    read(): Promise<Result<Import | null>> {
        throw new Error('todo');
    }

    replace(_imported: Import): void {
        throw new Error('todo');
    }
}
