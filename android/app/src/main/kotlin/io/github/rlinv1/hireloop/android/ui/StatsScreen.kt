package io.github.rlinv1.hireloop.android.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.rlinv1.hireloop.android.AppViewModel
import io.github.rlinv1.hireloop.core.Account
import io.github.rlinv1.hireloop.core.Stats
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToInt

@Composable
fun StatsScreen(model: AppViewModel, account: Account) {
    val state by model.stats.collectAsStateWithLifecycle()
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Statistics", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            TextButton(onClick = { model.refreshStats() }, enabled = !state.loading) { Text("Refresh") }
        }
        state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        val stats = state.stats
        if (stats == null) {
            if (state.loading) {
                Box(Modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
            }
        } else {
            StatsBody(stats)
        }
        Spacer(Modifier.height(12.dp))
        Text("Signed in as ${account.email}", color = Brand.Muted, style = MaterialTheme.typography.bodySmall)
        val signingOut by model.signingOut.collectAsStateWithLifecycle()
        OutlinedButton(onClick = { model.signOut() }, enabled = !signingOut, modifier = Modifier.fillMaxWidth()) {
            Text(if (signingOut) "Signing out…" else "Sign out")
        }
    }
}

@Composable
private fun StatsBody(stats: Stats) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Tile("Applied", stats.applied.toString(), "${stats.appliedLast7Days} in the last 7 days", Modifier.weight(1f), accent = true)
        Tile("In the queue", stats.queued.toString(), "for the extension to fill", Modifier.weight(1f))
    }
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Tile("Heard back", percent(stats.responseRate), "interview, offer or no", Modifier.weight(1f))
        Tile("Interview rate", percent(stats.interviewRate), "interview or offer", Modifier.weight(1f))
    }
    Panel("Applied per week") { WeekBars(stats) }
    Panel("Where your applications stand") {
        StageRow("Needs you", stats.needsYou, Brand.Skip)
        StageRow("In progress", stats.inProgress, Brand.Indigo)
        StageRow("Interviewing", stats.interviewing, Brand.Indigo)
        StageRow("Offers", stats.offers, Brand.Mint)
        StageRow("Rejected", stats.rejected, Brand.Muted)
        StageRow("Saved", stats.saved, Brand.Muted)
        StageRow("Skipped", stats.skipped, Brand.Muted)
    }
}

private fun percent(rate: Double?) = rate?.let { "${(it * 100).roundToInt()}%" } ?: "–"

@Composable
private fun Tile(label: String, value: String, note: String, modifier: Modifier = Modifier, accent: Boolean = false) {
    Column(
        modifier
            .testTag("tile:$label")
            .clip(RoundedCornerShape(12.dp))
            .background(if (accent) Brand.Tint else Brand.Panel)
            .border(1.dp, Brand.Line, RoundedCornerShape(12.dp))
            .padding(14.dp),
    ) {
        Text(label, color = Brand.Muted, style = MaterialTheme.typography.labelLarge)
        Text(value, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, color = if (accent) Brand.IndigoDark else Brand.Ink)
        Text(note, color = Brand.Muted, style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun Panel(title: String, content: @Composable () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Brand.Panel)
            .border(1.dp, Brand.Line, RoundedCornerShape(12.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(title, fontWeight = FontWeight.SemiBold)
        content()
    }
}

@Composable
private fun StageRow(label: String, count: Int, color: Color) {
    Row(Modifier.testTag("stage:$label"), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.padding(end = 10.dp).clip(RoundedCornerShape(99.dp)).background(color).padding(5.dp))
        Text(label, modifier = Modifier.weight(1f))
        Text(count.toString(), fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun WeekBars(stats: Stats) {
    val most = stats.weeks.maxOfOrNull { it.applied }?.coerceAtLeast(1) ?: 1
    val label = DateTimeFormatter.ofPattern("MMM d", Locale.US)
    Row(
        Modifier.fillMaxWidth().height(140.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.Bottom,
    ) {
        stats.weeks.forEachIndexed { i, week ->
            Column(Modifier.weight(1f).fillMaxHeight(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Bottom) {
                Text(week.applied.toString(), style = MaterialTheme.typography.labelSmall, color = Brand.Muted)
                val share = week.applied.toFloat() / most
                Box(
                    Modifier
                        .fillMaxWidth()
                        .fillMaxHeight(0.7f * share.coerceAtLeast(0.02f))
                        .clip(RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp))
                        .background(if (i == stats.weeks.lastIndex) Brand.Indigo else Brand.Tint),
                )
            }
        }
    }
    Row(Modifier.fillMaxWidth()) {
        Text(stats.weeks.first().start.format(label), style = MaterialTheme.typography.labelSmall, color = Brand.Muted, modifier = Modifier.weight(1f))
        Text("This week", style = MaterialTheme.typography.labelSmall, color = Brand.Muted)
    }
}
