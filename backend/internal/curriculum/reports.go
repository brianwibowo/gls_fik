package curriculum

import (
	"gls_fik/backend/internal/model"
	"math"
	"strings"
)

func ReportScore(items []model.AthleteReportItem) (earned, maximum, percentage float64) {
	for _, item := range items {
		points := ItemPoints(item.Points, len(items))
		maximum += points
		if item.Status == "understood" {
			earned += points
		}
	}
	if maximum > 0 {
		percentage = math.Round(earned/maximum*10000) / 100
	}
	return
}

func RebaseReport(report *model.AthleteReport, video model.Video) bool {
	video.CategoryID = report.CategoryID
	oldDefinitions := make([]model.VideoChecklistItem, 0, len(report.Items))
	oldByID := map[string]model.AthleteReportItem{}
	for _, old := range report.Items {
		oldDefinitions = append(oldDefinitions, model.VideoChecklistItem{ID: old.ItemID, Name: old.Name})
		oldByID[old.ItemID] = old
	}
	definitions, known := Definitions(video, oldDefinitions)
	if !known {
		return false
	}
	items := make([]model.AthleteReportItem, 0, len(definitions))
	for i, definition := range definitions {
		old, found := oldByID[definition.ID]
		status, note := "pending", ""
		if found {
			status, note = old.Status, old.Note
		}
		// Earlier vault reports assessed separate phases; mastery of the combined routine requires them all.
		if !found && video.CategoryID == "cat-vt" && len(report.Items) > 0 {
			status = "understood"
			notes := []string{}
			for _, phase := range report.Items {
				if phase.Status != "understood" {
					status = "pending"
				}
				if phase.Note != "" {
					notes = append(notes, phase.Name+": "+phase.Note)
				}
			}
			note = strings.Join(notes, "\n")
			runes := []rune(note)
			if len(runes) > 2000 {
				note = string(runes[:1997]) + "..."
			}
		}
		if status != "understood" {
			status = "pending"
		}
		items = append(items, model.AthleteReportItem{ReportID: report.ID, ItemID: definition.ID, Name: definition.Name, Points: definition.Points, Status: status, Note: note, Order: i})
	}
	report.Items = items
	report.ScoringVersion = Version()
	ApplyReportScore(report)
	return true
}

func ApplyReportScore(report *model.AthleteReport) {
	report.TotalCount = len(report.Items)
	report.MasteredCount = 0
	for _, item := range report.Items {
		if item.Status == "understood" {
			report.MasteredCount++
		}
	}
	report.UnmasteredCount = report.TotalCount - report.MasteredCount
	_, _, report.Percentage = ReportScore(report.Items)
}
