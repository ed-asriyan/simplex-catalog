<script lang="ts">
    import QRCode from '@castlenine/svelte-qrcode';

    let { address }: { address: string } = $props();
</script>

<div role="img" aria-label="QR code of the address" class="overflow-hidden rounded-lg bg-white *:w-full [&_img]:w-full [&_svg]:h-auto [&_svg]:w-full">
    {#key address}<QRCode data={address} isResponsive padding={3} />{/key}
</div>
