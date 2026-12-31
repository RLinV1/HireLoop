package io.github.rlinv1.hireloop.android.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.rlinv1.hireloop.android.AppViewModel
import io.github.rlinv1.hireloop.core.AutoApplyPermission
import io.github.rlinv1.hireloop.core.AutoApplySwitch

/**
 * The Auto Apply tab: the switches of the website's Settings > Auto Apply, then the statistics, which used
 * to be a tab of their own. Kept to one scrolling column.
 */
@Composable
fun AutoApplyScreen(model: AppViewModel) {
    val state by model.autoApply.collectAsStateWithLifecycle()
    val stats by model.stats.collectAsStateWithLifecycle()
    var asking by rememberSaveable { mutableStateOf(false) }
    if (asking) {
        Permission(onCancel = { asking = false }) {
            asking = false
            model.setAutoApply(AutoApplySwitch.ENABLED, true)
        }
    }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Auto Apply", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            TextButton(
                onClick = {
                    model.refreshStats()
                    model.refreshAutoApply()
                },
                enabled = !stats.loading,
            ) { Text("Refresh") }
        }
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(Brand.Panel)
                .border(1.dp, Brand.Line, RoundedCornerShape(12.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            val settings = state.settings
            if (settings == null) {
                Text(state.error ?: "Loading your settings…", color = if (state.error != null) MaterialTheme.colorScheme.error else Brand.Muted)
            } else {
                AutoApplySwitch.entries.forEach { switch ->
                    Choice(
                        tag = switch.key.replace('_', '-'),
                        title = switch.title,
                        line = switch.line,
                        on = settings.isOn(switch),
                        enabled = !state.saving,
                    ) { on ->
                        if (switch == AutoApplySwitch.ENABLED && on) {
                            asking = true
                        } else {
                            model.setAutoApply(switch, on)
                        }
                    }
                }
                state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        }
        Text("Statistics", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        StatsContent(stats)
    }
}

@Composable
private fun Permission(onCancel: () -> Unit, onAllow: () -> Unit) {
    AlertDialog(
        onDismissRequest = onCancel,
        title = { Text(AutoApplyPermission.TITLE) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(AutoApplyPermission.ABOUT)
                Text("You let HireLoop:", fontWeight = FontWeight.SemiBold)
                AutoApplyPermission.allows.forEach { Text("\u2022 $it") }
                Text(AutoApplyPermission.AFTER)
            }
        },
        confirmButton = { TextButton(onClick = onAllow, modifier = Modifier.testTag("allow-auto-apply")) { Text("Turn On Auto Apply") } },
        dismissButton = { TextButton(onClick = onCancel) { Text("Not Now") } },
    )
}

@Composable
private fun Choice(tag: String, title: String, line: String, on: Boolean, enabled: Boolean, onChange: (Boolean) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f).padding(end = 12.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold)
            Text(line, color = Brand.Muted, style = MaterialTheme.typography.bodySmall)
        }
        Switch(
            checked = on,
            onCheckedChange = onChange,
            enabled = enabled,
            modifier = Modifier.testTag("switch:$tag"),
            colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = Brand.Indigo),
        )
    }
}
