using LiveGenFormEngineServer.Repository;
using Microsoft.AspNetCore.Http;

namespace LiveGenFormEngineServer.Services
{
    public interface ICloudFileService
    {
        Task<CloudDriveResult> ListAsync(string relativePath);
        Task<CloudDriveResult> UploadAsync(IFormFile file, string relativePath);
        Task<CloudDriveResult> DeleteAsync(string relativePath);
        Task<CloudDriveResult> MoveToTrashAsync(string relativePath);
        Task<CloudDriveResult> ListTrashAsync();
        Task<CloudDriveResult> RestoreFromTrashAsync(string name);
        Task<CloudDriveResult> EmptyTrashAsync();
        Task<CloudDriveResult> CreateFolderAsync(string relativePath);
        Task<CloudDriveResult> RenameAsync(string oldPath, string newPath);
        Task<CloudDriveResult> CopyAsync(string source, string destination);
        Task<CloudDriveResult> CopyBatchAsync(List<string> sources, string targetFolder);
        Task<CloudDriveResult> MoveAsync(string source, string destination);
        Task<CloudDriveResult> MoveBatchAsync(List<string> sources, string targetFolder);
        Task<CloudDriveResult> DownloadAsync(string relativePath);
        Task<CloudDriveResult> PreviewAsync(string relativePath);
        Task<CloudDriveResult> GenerateShareLinkAsync(string relativePath, int expiryHours, string requestBase);
        Task<CloudDriveResult> GetSharedFileAsync(string token, bool inline);
        Task<CloudDriveResult> GetStorageInfoAsync();
    }

    public class CloudFileService : ICloudFileService
    {
        private readonly CloudFileRepository _repo;

        public CloudFileService(CloudFileRepository repo)
        {
            _repo = repo;
        }

        public Task<CloudDriveResult> ListAsync(string relativePath) => _repo.ListAsync(relativePath);
        public Task<CloudDriveResult> UploadAsync(IFormFile file, string relativePath) => _repo.UploadAsync(file, relativePath);
        public Task<CloudDriveResult> DeleteAsync(string relativePath) => _repo.DeleteAsync(relativePath);
        public Task<CloudDriveResult> MoveToTrashAsync(string relativePath) => _repo.MoveToTrashAsync(relativePath);
        public Task<CloudDriveResult> ListTrashAsync() => _repo.ListTrashAsync();
        public Task<CloudDriveResult> RestoreFromTrashAsync(string name) => _repo.RestoreFromTrashAsync(name);
        public Task<CloudDriveResult> EmptyTrashAsync() => _repo.EmptyTrashAsync();
        public Task<CloudDriveResult> CreateFolderAsync(string relativePath) => _repo.CreateFolderAsync(relativePath);
        public Task<CloudDriveResult> RenameAsync(string oldPath, string newPath) => _repo.RenameAsync(oldPath, newPath);
        public Task<CloudDriveResult> CopyAsync(string source, string destination) => _repo.CopyAsync(source, destination);
        public Task<CloudDriveResult> CopyBatchAsync(List<string> sources, string targetFolder) => _repo.CopyBatchAsync(sources, targetFolder);
        public Task<CloudDriveResult> MoveAsync(string source, string destination) => _repo.MoveAsync(source, destination);
        public Task<CloudDriveResult> MoveBatchAsync(List<string> sources, string targetFolder) => _repo.MoveBatchAsync(sources, targetFolder);
        public Task<CloudDriveResult> DownloadAsync(string relativePath) => _repo.DownloadAsync(relativePath);
        public Task<CloudDriveResult> PreviewAsync(string relativePath) => _repo.PreviewAsync(relativePath);
        public Task<CloudDriveResult> GenerateShareLinkAsync(string relativePath, int expiryHours, string requestBase) => _repo.GenerateShareLinkAsync(relativePath, expiryHours, requestBase);
        public Task<CloudDriveResult> GetSharedFileAsync(string token, bool inline) => _repo.GetSharedFileAsync(token, inline);
        public Task<CloudDriveResult> GetStorageInfoAsync() => _repo.GetStorageInfoAsync();
    }
}

