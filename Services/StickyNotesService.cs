using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public class StickyNotesService
    {
        private readonly StickyNotesRepository _stickyNotesRepository;

        public StickyNotesService(StickyNotesRepository stickyNotesRepository)
        {
            _stickyNotesRepository = stickyNotesRepository;
        }

        public Task<Dictionary<string, object>> AddNoteAsync(StickyNoteUpsertModel note)
            => _stickyNotesRepository.AddNoteAsync(note);

        public Task<Dictionary<string, object>> UpdateNoteAsync(Guid recordId, StickyNoteUpsertModel note)
            => _stickyNotesRepository.UpdateNoteAsync(recordId, note);

        public Task<Dictionary<string, object>> DeleteNoteAsync(Guid recordId)
            => _stickyNotesRepository.DeleteNoteAsync(recordId);

        public Task<List<Dictionary<string, object>>> ListNotesAsync()
            => _stickyNotesRepository.ListNotesAsync();

        public Task<(byte[] Content, string FileName)> ExportBackupAsync()
            => _stickyNotesRepository.ExportBackupAsync();

        public Task<Dictionary<string, object>> ImportBackupAsync(Stream stream)
            => _stickyNotesRepository.ImportBackupAsync(stream);

        public Task<Dictionary<string, object>> SendBackupToEmailAsync(string toEmail)
            => _stickyNotesRepository.SendBackupToEmailAsync(toEmail);
    }
}
