<script lang="ts">
	import { Verdagraph } from '@vdg-webapp/ui';

	import { workspaceId } from '$lib/seeds/workspace';
</script>

<Verdagraph contextParams={{ defaultSelectedWorkspaceId: workspaceId }} />
