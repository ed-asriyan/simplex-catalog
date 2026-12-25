import { toast } from 'svelte-sonner';
import type { Copying } from '@/ports';

/** Copies an address and says so (US-B6, US-C14, US-D2, US-D15), or what the browser refused it with. */
export async function copyAddress(copying: Copying, address: string): Promise<void> {
    const copied = await copying.copy(address);
    if (copied.ok) toast.success('Address copied');
    else toast.error(copied.error);
}
