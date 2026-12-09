/** Linked to its field with aria-describedby; read when focus reaches the field. */
export default function FieldError({ id, message }) {
  if (!message) return null
  return (
    <p id={id} className="profile__error">
      {message}
    </p>
  )
}
