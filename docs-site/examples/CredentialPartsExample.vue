<script setup lang="ts">
import { InviteCodeChip, InviteStatusChip, MaskedToken, TokenStatusChip } from '@inator3000/ui-kit/v2'

// The small parts the lists are built from, on their own.
</script>

<template>
  <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
    <MaskedToken prefix="tk_" last4="7f2a" :mask="12" />
    <MaskedToken prefix="mn_" last4="91c0" />
    <InviteCodeChip code="WI-7HX9-AS" />
    <TokenStatusChip status="active" />
    <TokenStatusChip status="expired" />
    <TokenStatusChip status="revoked" />
    <InviteStatusChip status="unused" />
    <InviteStatusChip status="redeemed" />
    <InviteStatusChip status="expired" />
    <InviteStatusChip status="revoked" />
  </div>
</template>
